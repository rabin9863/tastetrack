import { Timestamp, type DocumentSnapshot, type Firestore, type Transaction } from "firebase-admin/firestore";
import { analyticsFeatures, analyticsPermissions, type AnalyticsKind } from "@/config/analytics";
import { getPlan, hasPlanFeature, trialDays, type PlanFeature } from "@/config/plans";
import { hasPermission, isCafeRole, type Permission } from "@/config/roles";
import {
  BRANCHES_COLLECTION, CAFES_COLLECTION, CAFE_MEMBERSHIPS_COLLECTION, PLATFORM_USERS_COLLECTION,
  SUBSCRIPTIONS_COLLECTION, USERS_COLLECTION, membershipId,
} from "@/constants/firestore";

export class SalesRequestError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

export function salesId(value: unknown) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(value)) {
    throw new SalesRequestError("A sales record or workspace identifier is invalid.");
  }
  return value;
}

function millis(value: unknown) {
  if (value instanceof Timestamp) return value.toMillis();
  if (value instanceof Date) return value.getTime();
  return typeof value === "string" ? Date.parse(value) : NaN;
}

function cafeAccessRefs(db: Firestore, uid: string, cafeId: string) {
  return [
    db.collection(USERS_COLLECTION).doc(uid),
    db.collection(PLATFORM_USERS_COLLECTION).doc(uid),
    db.collection(CAFE_MEMBERSHIPS_COLLECTION).doc(membershipId(cafeId, uid)),
    db.collection(CAFES_COLLECTION).doc(cafeId),
  ];
}

function requireCafeAccess(records: DocumentSnapshot[], uid: string, cafeId: string, permission: Permission) {
  const [user, platform, membership, cafe] = records.map((record) => record.data());
  const role = membership?.role;
  const belongs = membership?.status === "active" && membership.userId === uid && membership.cafeId === cafeId;
  const cafeOpen = cafe?.status === "active" || (cafe?.status === "pending" && cafe.ownerUserId === uid);
  if (user?.status !== "active" || platform?.status === "disabled"
    || (platform?.role === "super_admin" && platform.status === "active")
    || !belongs || !isCafeRole(role) || !hasPermission(role, permission) || !cafeOpen) {
    throw new SalesRequestError("You don’t have access to this cafe or branch.", 403);
  }
  return { role, branchIds: membership.branchIds as string[] | undefined,
    branchRestricted: role === "cafe_staff" || (role === "cafe_admin" && typeof membership.staffProfileId === "string"),
    cafe, cafeName: cafe.name as string, userName: user.displayName as string };
}

export async function authorizeWorkspaceChange(
  transaction: Transaction, db: Firestore, uid: string, cafeId: string, permission: Permission, ownerOnly = true,
) {
  const records = await transaction.getAll(
    ...cafeAccessRefs(db, uid, cafeId), db.collection(SUBSCRIPTIONS_COLLECTION).doc(cafeId),
  );
  const actor = requireCafeAccess(records.slice(0, 4), uid, cafeId, permission);
  if (ownerOnly && (actor.role !== "cafe_owner" || actor.cafe.ownerUserId !== uid)) {
    throw new SalesRequestError("Only the cafe owner can make this change.", 403);
  }
  return { ...actor, plan: activeSubscription(records[4], cafeId, new Date()) };
}

export function requireAssignedBranch(actor: { branchRestricted: boolean; branchIds?: string[] }, branchId: string | null) {
  if (actor.branchRestricted && (!branchId || !actor.branchIds?.includes(branchId))) {
    throw new SalesRequestError("You don’t have access to this branch.", 403);
  }
}

export async function authorizeCoreMutation(
  transaction: Transaction, db: Firestore, uid: string, cafeId: string, permission: Permission, feature: PlanFeature,
) {
  const records = await transaction.getAll(
    ...cafeAccessRefs(db, uid, cafeId), db.collection(SUBSCRIPTIONS_COLLECTION).doc(cafeId),
  );
  const actor = requireCafeAccess(records.slice(0, 4), uid, cafeId, permission);
  if (!hasPlanFeature(activeSubscription(records[4], cafeId, new Date()), feature)) {
    throw new SalesRequestError("Your subscription does not include this action.", 403);
  }
  return actor;
}

export async function requireCoreBranch(transaction: Transaction, db: Firestore, cafeId: string, branchId: string, active = false) {
  const branch = (await transaction.get(db.collection(BRANCHES_COLLECTION).doc(branchId))).data();
  if (branch?.cafeId !== cafeId || (active && branch.status !== "active")) {
    throw new SalesRequestError("You don’t have access to this cafe or branch.", 403);
  }
}

export function activeSubscription(subscription: DocumentSnapshot, cafeId: string, now: Date) {
  const data = subscription.data();
  const trialEnds = millis(data?.trialEndsAt);
  const trialExpiry = Number.isFinite(trialEnds) ? trialEnds : millis(data?.startDate) + trialDays * 86_400_000;
  const active = data?.cafeId === cafeId && (data.status === "active" || (data.status === "trial" && trialExpiry > now.getTime()));
  const plan = active ? getPlan(data?.planId) : null;
  return plan?.status === "active" ? plan : null;
}

export async function authorizeImport(transaction: Transaction, db: Firestore, uid: string, cafeId: string) {
  const records = await transaction.getAll(
    ...cafeAccessRefs(db, uid, cafeId), db.collection(SUBSCRIPTIONS_COLLECTION).doc(cafeId),
  );
  const actor = requireCafeAccess(records.slice(0, 4), uid, cafeId, "imports:manage");
  if (actor.branchRestricted || !hasPlanFeature(activeSubscription(records[4], cafeId, new Date()), "historicalImport")) {
    throw new SalesRequestError("Historical import requires an active subscription with migration access.", 403);
  }
  return actor;
}

export async function authorizeAnalyticsRead(
  transaction: Transaction, db: Firestore, uid: string, cafeId: string, branchId: string | null, kind: AnalyticsKind, feature?: PlanFeature,
) {
  const records = await transaction.getAll(
    ...cafeAccessRefs(db, uid, cafeId), db.collection(SUBSCRIPTIONS_COLLECTION).doc(cafeId),
    ...(branchId ? [db.collection(BRANCHES_COLLECTION).doc(branchId)] : []),
  );
  const actor = requireCafeAccess(records.slice(0, 4), uid, cafeId, analyticsPermissions[kind]);
  const plan = activeSubscription(records[4], cafeId, new Date());
  requireAssignedBranch(actor, branchId);
  if (!plan || (branchId && records[5].get("cafeId") !== cafeId)
    || !hasPlanFeature(plan, analyticsFeatures[kind]) || (feature && !hasPlanFeature(plan, feature))) {
    throw new SalesRequestError("Analytics are unavailable for this branch or subscription.", 403);
  }
  return plan;
}

export async function authorizePerformanceRead(
  transaction: Transaction, db: Firestore, uid: string, cafeId: string, branchId: string | null,
) {
  const records = await transaction.getAll(
    ...cafeAccessRefs(db, uid, cafeId), db.collection(SUBSCRIPTIONS_COLLECTION).doc(cafeId),
  );
  const actor = requireCafeAccess(records.slice(0, 4), uid, cafeId, "dashboard:view");
  const plan = activeSubscription(records[4], cafeId, new Date());
  requireAssignedBranch(actor, branchId);
  if (!plan || !hasPlanFeature(plan, "dashboard") || !hasPlanFeature(plan, "salesAnalytics")
    || !hasPermission(actor.role, "analytics:sales:view")) {
    throw new SalesRequestError("Business performance is unavailable for this branch or subscription.", 403);
  }
  if (branchId) await requireCoreBranch(transaction, db, cafeId, branchId);
  return { role: actor.role, plan };
}

export async function authorizeSale(
  transaction: Transaction, db: Firestore, uid: string, cafeId: string, branchId: string,
  permission: Permission, now: Date,
) {
  const records = await transaction.getAll(
    ...cafeAccessRefs(db, uid, cafeId),
    db.collection(BRANCHES_COLLECTION).doc(branchId),
    db.collection(SUBSCRIPTIONS_COLLECTION).doc(cafeId),
  );
  const actor = requireCafeAccess(records.slice(0, 4), uid, cafeId, permission);
  const branch = records[4].data();
  requireAssignedBranch(actor, branchId);
  if (branch?.cafeId !== cafeId || (permission !== "orders:cancel" && branch.status !== "active")) {
    throw new SalesRequestError("You don’t have access to this cafe or branch.", 403);
  }
  const plan = activeSubscription(records[5], cafeId, now);
  if (!hasPlanFeature(plan, "orders") || (permission !== "orders:cancel"
    && (!hasPlanFeature(plan, "pos") || !hasPlanFeature(plan, "billing")))) {
    throw new SalesRequestError("An active POS, orders, and billing subscription is required.", 403);
  }
  const receiptText = (value: unknown) => typeof value === "string" && value.trim() ? value : null;
  return { cafeName: actor.cafeName, branchName: branch.name as string, userName: actor.userName,
    receipt: {
      address: receiptText(branch.address) ?? receiptText(actor.cafe.address),
      phone: receiptText(branch.phone) ?? receiptText(actor.cafe.phone),
      email: receiptText(actor.cafe.email), panNumber: receiptText(actor.cafe.panNumber),
    },
  };
}
