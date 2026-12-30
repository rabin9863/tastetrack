import { randomUUID } from "node:crypto";
import type { Auth, DecodedIdToken, UserRecord } from "firebase-admin/auth";
import { FieldValue, Timestamp, type DocumentData, type Firestore, type Transaction } from "firebase-admin/firestore";
import {
  CAFES_COLLECTION, PLATFORM_USERS_COLLECTION, STAFF_PROFILES_COLLECTION, USERS_COLLECTION,
} from "@/constants/firestore";
import { salesAdmin } from "@/services/server/firebaseAdmin";
import { authorizeWorkspaceChange, salesId, SalesRequestError } from "@/services/server/salesAccess";
import { requestStaffEmail, reserveStaffEmail, staffEmailIntervalMs } from "@/services/server/staffAccessEmail";
import {
  isStaffRole, readStaffLink, requireStaffBranches, revokeStaffLink, staffInvitations, staffRoles, staffSeatUsage,
} from "@/services/server/staffRecords";
import { runIdempotentTransaction } from "@/services/server/transactions";
import { capacityChange, requireCapacity, requireWorkspacePlan, workspaceAudit, workspaceCapacity } from "@/services/server/workspaceRecords";
import { option, optionalEmail } from "@/utils/coreValidation";

const inviteLifetimeMs = 7 * 86_400_000;

function authCode(error: unknown) {
  return error && typeof error === "object" && "code" in error ? error.code : null;
}

function availableIdentity(user: UserRecord, email: string) {
  return !user.disabled && user.email?.toLowerCase() === email;
}

async function findOrCreateIdentity(auth: Auth, email: string, displayName: string, linkedUid?: string) {
  try {
    const account = linkedUid ? await auth.getUser(linkedUid) : await auth.getUserByEmail(email);
    return { account, created: false };
  } catch (error) {
    if (authCode(error) !== "auth/user-not-found") throw new SalesRequestError("Firebase could not check the account. Try again.", 503);
    if (linkedUid) throw new SalesRequestError("The linked Firebase account is unavailable. Review the existing account.", 409);
  }
  try {
    return { account: await auth.createUser({ email, displayName }), created: true };
  } catch (error) {
    if (authCode(error) === "auth/email-already-exists") {
      const account = await auth.getUserByEmail(email).catch(() => {
        throw new SalesRequestError("Firebase could not reload the account. Resend account setup to retry.", 503);
      });
      return { account, created: false };
    }
    throw new SalesRequestError("Firebase could not prepare the account. Resend account setup to retry.", 503);
  }
}

function credentialsValidSince(account: UserRecord) {
  return Math.floor(Date.parse(account.tokensValidAfterTime ?? "") / 1000) || 0;
}

function requireEmployee(staff: DocumentData | undefined, cafeId: string): asserts staff is DocumentData {
  if (staff?.cafeId !== cafeId) throw new SalesRequestError("Staff record not found.", 404);
}

function requireActiveEmployee(staff: DocumentData) {
  if (staff.employmentStatus !== "active") throw new SalesRequestError("Activate the employment record first.", 409);
}

function emailRecentlyRequested(timestamp: unknown) {
  return timestamp instanceof Timestamp && Date.now() - timestamp.toMillis() < staffEmailIntervalMs;
}

function requireActiveCafeForStaffEmail(status: unknown) {
  if (status !== "active") throw new SalesRequestError("Staff setup and recovery emails require an active cafe.", 403);
}

async function assertEligibleAccount(transaction: Transaction, db: Firestore, uid: string) {
  const [profile, platform] = await transaction.getAll(db.collection(USERS_COLLECTION).doc(uid), db.collection(PLATFORM_USERS_COLLECTION).doc(uid));
  if ((profile.exists && profile.get("status") !== "active") || platform.exists) {
    throw new SalesRequestError("This account cannot be assigned to the staff directory.", 409);
  }
  return profile;
}

export async function writeStaffAccess(db: Firestore, uid: string, body: unknown) {
  const input = body as { cafeId?: unknown; id?: unknown; action?: unknown; role?: string } | null;
  const cafeId = salesId(input?.cafeId);
  const id = salesId(input?.id);
  const action = input?.action;
  if (action !== "activate" && action !== "resend" && action !== "manage" && action !== "revoke" && action !== "reset") {
    throw new SalesRequestError("Choose a valid login access action.");
  }
  const role = action === "activate" || action === "manage" ? option(input?.role ?? "", staffRoles, "staff role") : null;
  const staffRef = db.collection(STAFF_PROFILES_COLLECTION).doc(id);
  const inviteRef = db.collection(staffInvitations).doc(id);
  const capacity = workspaceCapacity(db, cafeId);

  const prepared = await runIdempotentTransaction(db, async (transaction) => {
    const actor = await authorizeWorkspaceChange(transaction, db, uid, cafeId, "staff:manage");
    const [profile, invitation] = await transaction.getAll(staffRef, inviteRef);
    const staff = profile.data();
    requireEmployee(staff, cafeId);
    const pending = invitation.get("status") === "pending";
    const linkedUid = staff.userId ? salesId(staff.userId) : undefined;
    const link = linkedUid ? await readStaffLink(transaction, db, cafeId, id, linkedUid) : null;
    const updatedAt = FieldValue.serverTimestamp();

    if (action === "revoke") {
      if (!pending && staff.loginState === "revoked" && (!link?.member || link.member.status === "suspended")) return null;
      if (!pending && !linkedUid) return null;
      transaction.update(staffRef, { ...revokeStaffLink(transaction, staff, link, invitation), updatedAt });
      transaction.set(capacity, capacityChange());
      workspaceAudit(transaction, db, cafeId, uid, "staff.access.revoke", id);
      return null;
    }

    requireActiveEmployee(staff);
    if (action !== "manage") requireActiveCafeForStaffEmail(actor.cafe.status);
    if (action === "reset") {
      if (!linkedUid || link?.member?.status !== "active") throw new SalesRequestError("This employee does not have active login access.", 409);
      if (emailRecentlyRequested(staff.lastRecoveryAttemptAt) || !(await reserveStaffEmail(transaction, db, cafeId, id, "recovery"))) {
        return { kind: "recent" } as const;
      }
      transaction.update(staffRef, { lastRecoveryAttemptAt: updatedAt });
      workspaceAudit(transaction, db, cafeId, uid, "staff.access.recoveryRequested", id);
      return { kind: "reset", linkedUid } as const;
    }

    const plan = requireWorkspacePlan(actor.plan);
    await requireStaffBranches(transaction, db, cafeId, staff.branchIds ?? [], true);
    if (action === "manage") {
      if (!pending && link?.member?.status !== "active") throw new SalesRequestError("Activate login access before changing permissions.", 409);
      const previous = pending ? invitation.get("role") : link?.member?.role;
      if (previous === role && (pending || link?.member?.staffProfileId === id)) return null;
      if (pending) {
        transaction.update(inviteRef, { role, updatedAt });
        transaction.update(staffRef, { pendingLoginRole: role, updatedAt });
      }
      else if (link) transaction.update(link.ref, { role, branchIds: staff.branchIds, defaultBranchId: staff.defaultBranchId ?? null, staffProfileId: id, updatedAt });
      workspaceAudit(transaction, db, cafeId, uid, "staff.access.permissions", id, { role, previousRole: previous ?? null, branchIds: staff.branchIds });
      return null;
    }

    if (link?.member?.status === "active") throw new SalesRequestError("Login access is already active. Use Manage permissions or Password reset.", 409);
    if (action === "resend" && !pending) throw new SalesRequestError("There is no pending setup to resend.", 409);
    if (pending && role && invitation.get("role") !== role) throw new SalesRequestError("Use Manage permissions to change the pending role.", 409);
    if (pending && emailRecentlyRequested(invitation.get("lastEmailAttemptAt"))) return { kind: "recent" } as const;
    const email = optionalEmail(staff.email);
    if (!email) throw new SalesRequestError("Save an employee email address first.");

    let generation = invitation.get("generation") as string | undefined;
    const reservesSeat = link?.member?.status !== "invited";
    if (!pending) {
      await transaction.get(capacity);
      const [duplicates, seatUsage] = await Promise.all([
        transaction.get(db.collection(staffInvitations).where("cafeId", "==", cafeId).where("email", "==", email).where("status", "==", "pending").limit(1)),
        reservesSeat && plan.limits.staff !== null ? staffSeatUsage(transaction, db, cafeId) : null,
      ]);
      if (!duplicates.empty) throw new SalesRequestError("An employee record already has pending setup for this email.", 409);
      if (seatUsage !== null) requireCapacity(plan, "staff", seatUsage, "staff login seats");
    }
    // Reserve before any Firebase account preparation or email request. Retries share the same cafe budget.
    if (!(await reserveStaffEmail(transaction, db, cafeId, id, "setup"))) return { kind: "recent" } as const;
    if (!pending) {
      const expiresAt = Timestamp.fromMillis(Date.now() + inviteLifetimeMs);
      generation = randomUUID();
      transaction.set(inviteRef, { cafeId, staffId: id, email, candidateUid: null, role, ownerUid: uid,
        generation, expiresAt, status: "pending", createdAt: updatedAt, updatedAt });
      transaction.update(staffRef, { loginState: "pending", pendingLoginRole: role, loginInviteExpiresAt: expiresAt, accessSeatReserved: reservesSeat, updatedAt });
      transaction.set(capacity, capacityChange());
      workspaceAudit(transaction, db, cafeId, uid, "staff.access.invite", id, { role, branchIds: staff.branchIds });
    }
    return { kind: "setup", generation, email, displayName: staff.displayName as string, linkedUid } as const;
  });

  if (!prepared) return { id };
  if (prepared.kind === "recent") return { id, email: "recent" };
  const { auth } = salesAdmin();
  if (prepared.kind === "reset") {
    const account = await auth.getUser(prepared.linkedUid).catch(() => null);
    if (!account?.email || account.disabled) return { id, email: "unconfirmed" };
    return { id, email: await requestStaffEmail(account.email) };
  }

  const { account, created } = await findOrCreateIdentity(auth, prepared.email, prepared.displayName, prepared.linkedUid);
  if (!availableIdentity(account, prepared.email)) {
    throw new SalesRequestError("The Firebase account is unavailable or has changed email. Review the account before continuing.", 409);
  }
  await runIdempotentTransaction(db, async (transaction) => {
    const actor = await authorizeWorkspaceChange(transaction, db, uid, cafeId, "staff:manage");
    requireActiveCafeForStaffEmail(actor.cafe.status);
    const [profile, invite] = await transaction.getAll(staffRef, inviteRef);
    const staff = profile.data();
    requireEmployee(staff, cafeId);
    requireActiveEmployee(staff);
    if (invite.get("status") !== "pending" || invite.get("generation") !== prepared.generation) {
      throw new SalesRequestError("This setup changed while the account was being prepared. Refresh the staff record.", 409);
    }
    const alreadyBound = invite.get("candidateUid");
    if ((alreadyBound && alreadyBound !== account.uid) || (staff.userId && staff.userId !== account.uid)) {
      throw new SalesRequestError("The Firebase identity changed during setup. Revoke this setup and try again.", 409);
    }
    const link = await readStaffLink(transaction, db, cafeId, id, account.uid);
    await assertEligibleAccount(transaction, db, account.uid);
    if (link.member && link.member.staffProfileId !== id && staff.userId !== account.uid) {
      throw new SalesRequestError("This account already has a membership in this cafe. Review the existing staff link.", 409);
    }
    const updatedAt = FieldValue.serverTimestamp();
    const expiresAt = Timestamp.fromMillis(Date.now() + inviteLifetimeMs);
    // An unverified pre-existing account can have a password that was set by someone other than the mailbox owner.
    const credentialNotBefore = alreadyBound ? invite.get("credentialNotBefore") ?? null
      : !created && !account.emailVerified ? Math.max(credentialsValidSince(account) + 1, Math.floor(Date.now() / 1000)) : null;
    transaction.update(inviteRef, { candidateUid: account.uid, credentialNotBefore, lastEmailAttemptAt: updatedAt, expiresAt, updatedAt });
    transaction.update(staffRef, { loginInviteExpiresAt: expiresAt, updatedAt });
    workspaceAudit(transaction, db, cafeId, uid, "staff.access.setupRequested", id);
  });
  return { id, email: await requestStaffEmail(prepared.email) };
}

async function verifiedAccount(identity: DecodedIdToken) {
  if (!identity.email_verified || !identity.email) {
    throw new SalesRequestError("Verify your email address before opening staff invitations.", 403);
  }
  const account = await salesAdmin().auth.getUser(identity.uid).catch(() => null);
  const email = identity.email.toLowerCase();
  if (!account?.emailVerified || !availableIdentity(account, email)) {
    throw new SalesRequestError("Verify your current email address, then sign in again.", 403);
  }
  return { account, email };
}

export async function staffInvitationRequest(db: Firestore, uid: string, body: unknown, identity: DecodedIdToken) {
  const input = body as { action?: unknown; id?: unknown } | null;
  const { account, email } = await verifiedAccount(identity);
  if (input?.action === "list") {
    const matches = await db.collection(staffInvitations).where("candidateUid", "==", uid).where("status", "==", "pending").get();
    const invitations = await Promise.all(matches.docs.map(async (invite) => {
      if (invite.get("email") !== email || invite.get("expiresAt").toMillis() <= Date.now()) return null;
      const cafe = await db.collection(CAFES_COLLECTION).doc(salesId(invite.get("cafeId"))).get();
      return { id: invite.id, cafeName: cafe.get("name") as string, role: invite.get("role") as string };
    }));
    return { invitations: invitations.filter((invite) => invite !== null) };
  }
  if (input?.action !== "accept") throw new SalesRequestError("Choose a valid invitation action.");
  const id = salesId(input.id);
  return runIdempotentTransaction(db, async (transaction) => {
    const invitation = await transaction.get(db.collection(staffInvitations).doc(id));
    const invite = invitation.data();
    if (!invite || invite.candidateUid !== uid || invite.email !== email || !isStaffRole(invite.role)) {
      throw new SalesRequestError("Invitation not found for this verified email.", 404);
    }
    const cafeId = salesId(invite.cafeId);
    const staffRef = db.collection(STAFF_PROFILES_COLLECTION).doc(id);
    const staff = (await transaction.get(staffRef)).data();
    requireEmployee(staff, cafeId);
    requireActiveEmployee(staff);
    const link = await readStaffLink(transaction, db, cafeId, id, uid);
    if (invite.status === "accepted" && staff.userId === uid && link.member?.status === "active") return { cafeId, role: link.member.role };
    if (invite.status !== "pending" || invite.expiresAt.toMillis() <= Date.now()
      || (staff.userId && staff.userId !== uid) || staff.email !== email) {
      throw new SalesRequestError("This invitation is no longer available. Ask the cafe owner for setup again.", 409);
    }
    if (invite.credentialNotBefore && (credentialsValidSince(account) < invite.credentialNotBefore
      || identity.auth_time < invite.credentialNotBefore)) {
      throw new SalesRequestError("Set a new password using Firebase account recovery, then sign in again before accepting this invitation.", 409);
    }
    const owner = await authorizeWorkspaceChange(transaction, db, salesId(invite.ownerUid), cafeId, "staff:manage");
    requireWorkspacePlan(owner.plan);
    if (owner.cafe.status !== "active") throw new SalesRequestError("The cafe must be active before staff can join.", 409);
    if (link.member && link.member.staffProfileId !== id && staff.userId !== uid) {
      throw new SalesRequestError("This account already has a membership in this cafe.", 409);
    }
    const user = await assertEligibleAccount(transaction, db, uid);
    await requireStaffBranches(transaction, db, cafeId, staff.branchIds ?? [], true);
    const updatedAt = FieldValue.serverTimestamp();
    if (!user.exists) transaction.create(user.ref, {
      uid, email, displayName: account.displayName || staff.displayName, phoneNumber: null, status: "active", createdAt: updatedAt, updatedAt,
    });
    transaction.set(link.ref, {
      cafeId, userId: uid, role: invite.role, status: "active", staffProfileId: id, branchIds: staff.branchIds,
      defaultBranchId: staff.defaultBranchId ?? null, updatedAt,
      ...(link.member ? {} : { createdAt: updatedAt }),
    }, { merge: true });
    transaction.update(staffRef, { userId: uid, loginState: "active", pendingLoginRole: null, loginInviteExpiresAt: null, accessSeatReserved: false, updatedAt });
    transaction.update(invitation.ref, { status: "accepted", acceptedAt: updatedAt, updatedAt });
    transaction.set(workspaceCapacity(db, cafeId), capacityChange());
    workspaceAudit(transaction, db, cafeId, uid, "staff.access.accept", id, { role: invite.role, branchIds: staff.branchIds });
    return { cafeId, role: invite.role };
  });
}
