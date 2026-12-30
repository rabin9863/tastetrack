import { FieldValue, type DocumentData, type DocumentSnapshot, type Firestore, type Transaction } from "firebase-admin/firestore";
import {
  BRANCHES_COLLECTION, CAFE_MEMBERSHIPS_COLLECTION, STAFF_PROFILES_COLLECTION, membershipId,
} from "@/constants/firestore";
import { authorizeWorkspaceChange, requireAssignedBranch, salesId, SalesRequestError } from "@/services/server/salesAccess";
import { runIdempotentTransaction } from "@/services/server/transactions";
import {
  capacityChange, requireCapacity, requireWorkspacePlan, textField, workspaceAudit, workspaceCapacity,
} from "@/services/server/workspaceRecords";
import { maxStaffBranches, option, optionalEmail, optionalImage, optionalPhone, optionalText, recordStatuses, requiredText } from "@/utils/coreValidation";
import { nepalStartOfDay } from "@/utils/nepalDate";

export const staffInvitations = "staffAccessInvitations";
export const staffRoles = ["cafe_staff", "cafe_admin"] as const;
export const isStaffRole = (role: unknown) => role === "cafe_staff" || role === "cafe_admin";

export function staffDirectory(db: Firestore, cafeId: string) {
  return db.collection(STAFF_PROFILES_COLLECTION).where("cafeId", "==", cafeId);
}

export async function staffSeatUsage(transaction: Transaction, db: Firestore, cafeId: string) {
  const [members, reservations] = await Promise.all([
    transaction.get(db.collection(CAFE_MEMBERSHIPS_COLLECTION).where("cafeId", "==", cafeId)
      .where("role", "in", staffRoles).where("status", "in", ["active", "invited"]).count()),
    transaction.get(staffDirectory(db, cafeId).where("accessSeatReserved", "==", true).count()),
  ]);
  return members.data().count + reservations.data().count;
}

export async function readStaffLink(transaction: Transaction, db: Firestore, cafeId: string, id: string, candidateUid: string) {
  const ref = db.collection(CAFE_MEMBERSHIPS_COLLECTION).doc(membershipId(cafeId, candidateUid));
  const [record, linked] = await Promise.all([
    transaction.get(ref), transaction.get(staffDirectory(db, cafeId).where("userId", "==", candidateUid).limit(2)),
  ]);
  const member = record.data();
  if (linked.docs.some((entry) => entry.id !== id)
    || (member && (member.cafeId !== cafeId || member.userId !== candidateUid || !isStaffRole(member.role)
      || (member.staffProfileId && member.staffProfileId !== id)))) {
    throw new SalesRequestError("The account has a conflicting membership or staff link. The owner must review the existing records.", 409);
  }
  return { ref, member };
}

export async function requireStaffBranches(transaction: Transaction, db: Firestore, cafeId: string, branchIds: string[], requireOne = false) {
  if (!branchIds.length) {
    if (requireOne) throw new SalesRequestError("Assign at least one active branch for login access.");
    return;
  }
  const branches = await transaction.getAll(...branchIds.map((id) => db.collection(BRANCHES_COLLECTION).doc(salesId(id))));
  if (branches.some((branch) => branch.get("cafeId") !== cafeId || branch.get("status") !== "active")) {
    throw new SalesRequestError("Choose active branches from this cafe.", 409);
  }
}

function staffFields(input: unknown) {
  if ((input as { userId?: unknown } | null)?.userId != null) throw new SalesRequestError("Use the login access workflow to link an account.");
  const primary = textField(input, "defaultBranchId")?.trim() || null;
  const requested = (input as { branchIds?: unknown } | null)?.branchIds;
  if (!Array.isArray(requested) || requested.length > maxStaffBranches) {
    throw new SalesRequestError(`Assign up to ${maxStaffBranches} branches.`);
  }
  const branchIds = [...new Set([...(primary ? [salesId(primary)] : []), ...requested.map(salesId)])];
  if (branchIds.length > maxStaffBranches) throw new SalesRequestError(`Assign up to ${maxStaffBranches} branches.`);
  const date = textField(input, "joinedDate");
  return {
    displayName: requiredText(textField(input, "displayName") ?? "", "a staff name", 100),
    phoneNumber: optionalPhone(textField(input, "phoneNumber")),
    email: optionalEmail(textField(input, "email")),
    jobTitle: optionalText(textField(input, "jobTitle"), "a job title", 100),
    employmentStatus: option(textField(input, "employmentStatus") ?? "", recordStatuses, "employment status"),
    defaultBranchId: primary, branchIds,
    avatarUrl: optionalImage(textField(input, "avatarUrl")),
    joinedAt: date ? nepalStartOfDay(date) : null,
  };
}

export function revokeStaffLink(
  transaction: Transaction, staff: DocumentData,
  link: Awaited<ReturnType<typeof readStaffLink>> | null,
  invitation: DocumentSnapshot,
) {
  const updatedAt = FieldValue.serverTimestamp();
  if (invitation.get("status") === "pending") transaction.update(invitation.ref, { status: "revoked", updatedAt });
  if (link?.member && link.member.status !== "suspended") transaction.update(link.ref, { status: "suspended", updatedAt });
  return staff.userId || staff.loginState ? { loginState: "revoked", pendingLoginRole: null, loginInviteExpiresAt: null, accessSeatReserved: false } : {};
}

export async function writeStaffRecord(db: Firestore, uid: string, body: unknown) {
  const input = body as { cafeId?: unknown; id?: unknown; action?: unknown; fields?: unknown; status?: string } | null;
  const cafeId = salesId(input?.cafeId);
  const id = salesId(input?.id);
  const action = input?.action;
  if (action !== "create" && action !== "edit" && action !== "employment") throw new SalesRequestError("Choose a valid staff action.");
  const fields = action === "employment" ? null : staffFields(input?.fields);
  const status = fields?.employmentStatus ?? option(input?.status ?? "", recordStatuses, "employment status");
  const ref = db.collection(STAFF_PROFILES_COLLECTION).doc(id);
  const capacity = workspaceCapacity(db, cafeId);

  return runIdempotentTransaction(db, async (transaction) => {
    const actor = await authorizeWorkspaceChange(transaction, db, uid, cafeId, "staff:manage", false);
    const [stored, invitation] = await transaction.getAll(ref, db.collection(staffInvitations).doc(id));
    const staff = stored.data();
    if (action === "create" && staff) {
      if (staff.cafeId === cafeId && staff.createdByUserId === uid && fields
        && Object.entries(fields).every(([key, value]) => {
          const previous = staff[key];
          if (key === "joinedAt") return (previous?.toMillis() ?? null) === (fields.joinedAt?.getTime() ?? null);
          return JSON.stringify(previous) === JSON.stringify(value);
        })) return { id };
      throw new SalesRequestError("This staff identifier is already in use.", 409);
    }
    if (action !== "create" && staff?.cafeId !== cafeId) throw new SalesRequestError("Staff record not found.", 404);
    const branchIds = fields?.branchIds ?? staff?.branchIds ?? [];
    const assignmentsChanged = fields && (JSON.stringify(fields.branchIds) !== JSON.stringify(staff?.branchIds)
      || fields.defaultBranchId !== (staff?.defaultBranchId ?? null));
    if (actor.branchRestricted) {
      const assigned = [...new Set<string>([...(staff?.branchIds ?? []), ...branchIds])];
      if (!assigned.length) requireAssignedBranch(actor, null);
      for (const branchId of assigned) requireAssignedBranch(actor, branchId);
    }
    const accessExists = staff?.userId || invitation.get("status") === "pending";
    const changingStatus = status !== staff?.employmentStatus;
    const enforcingDeactivation = status === "inactive" && Boolean(accessExists);
    if (staff && accessExists && (assignmentsChanged || changingStatus || enforcingDeactivation || (fields && fields.email !== (staff.email ?? null)))
      && (actor.role !== "cafe_owner" || actor.cafe.ownerUserId !== uid)) {
      throw new SalesRequestError("The cafe owner manages employment and branch changes for staff with login access.", 403);
    }
    if (accessExists && fields && fields.email !== (staff?.email ?? null)) {
      throw new SalesRequestError("The login email is tied to the Firebase account. Use account recovery for that address.", 409);
    }
    const memberLink = staff?.userId && (changingStatus || assignmentsChanged || enforcingDeactivation)
      ? await readStaffLink(transaction, db, cafeId, id, salesId(staff.userId)) : null;
    if (assignmentsChanged || (status === "active" && changingStatus)) {
      await requireStaffBranches(transaction, db, cafeId, branchIds,
        status === "active" && (memberLink?.member?.status === "active" || invitation.get("status") === "pending"));
    }
    if (status === "active" && changingStatus) {
      const plan = requireWorkspacePlan(actor.plan);
      await transaction.get(capacity);
      if (plan.limits.staff !== null) {
        const active = await transaction.get(staffDirectory(db, cafeId).where("employmentStatus", "==", "active").count());
        requireCapacity(plan, "staff", active.data().count, "active staff records");
      }
    }
    const mustRevoke = status === "inactive" && (changingStatus || invitation.get("status") === "pending"
      || (memberLink?.member && memberLink.member.status !== "suspended"));
    if (action === "employment" && !changingStatus && !mustRevoke) return { id };
    const updatedAt = FieldValue.serverTimestamp();
    const access = staff && mustRevoke
      ? revokeStaffLink(transaction, staff, memberLink, invitation) : {};
    if (status === "active" && assignmentsChanged && memberLink?.member && !changingStatus) {
      transaction.update(memberLink.ref, { branchIds, defaultBranchId: fields?.defaultBranchId ?? null, updatedAt });
    }
    if (staff) transaction.update(ref, { ...(fields ?? { employmentStatus: status }), ...access, updatedAt });
    else transaction.create(ref, { ...fields, cafeId, userId: null, createdByUserId: uid, createdAt: updatedAt, updatedAt });
    if (changingStatus || mustRevoke) transaction.set(capacity, capacityChange());
    workspaceAudit(transaction, db, cafeId, uid, `staff.${action}`, id, { employmentStatus: status, branchIds });
    return { id };
  });
}
