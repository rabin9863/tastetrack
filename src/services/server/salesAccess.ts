import { Timestamp, type Firestore, type Transaction } from "firebase-admin/firestore";
import { getPlan, hasPlanFeature, trialDays } from "@/config/plans";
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

export async function authorizeSale(
  transaction: Transaction, db: Firestore, uid: string, cafeId: string, branchId: string,
  permission: Permission, now: Date,
) {
  const [user, platform, membership, cafe, branch, subscription] = (await transaction.getAll(
    db.collection(USERS_COLLECTION).doc(uid),
    db.collection(PLATFORM_USERS_COLLECTION).doc(uid),
    db.collection(CAFE_MEMBERSHIPS_COLLECTION).doc(membershipId(cafeId, uid)),
    db.collection(CAFES_COLLECTION).doc(cafeId),
    db.collection(BRANCHES_COLLECTION).doc(branchId),
    db.collection(SUBSCRIPTIONS_COLLECTION).doc(cafeId),
  )).map((record) => record.data());
  const role = membership?.role;
  const belongs = membership?.status === "active" && membership.userId === uid && membership.cafeId === cafeId;
  const cafeOpen = cafe?.status === "active" || (cafe?.status === "pending" && cafe.ownerUserId === uid);
  const branchOpen = branch?.cafeId === cafeId && (permission === "orders:cancel" || branch.status === "active");
  const trialEnds = millis(subscription?.trialEndsAt);
  const trialExpiry = Number.isFinite(trialEnds) ? trialEnds : millis(subscription?.startDate) + trialDays * 86_400_000;
  const subscribed = subscription?.cafeId === cafeId && (subscription.status === "active"
    || (subscription.status === "trial" && trialExpiry > now.getTime()));
  const plan = getPlan(subscription?.planId);
  if (user?.status !== "active" || (platform?.role === "super_admin" && platform.status === "active")
    || !belongs || !isCafeRole(role) || !hasPermission(role, permission) || !cafeOpen || !branchOpen
    || (role === "cafe_staff" && !membership.branchIds?.includes(branchId))) {
    throw new SalesRequestError("You don’t have access to this cafe or branch.", 403);
  }
  if (!subscribed || !hasPlanFeature(plan, "orders") || (permission !== "orders:cancel"
    && (!hasPlanFeature(plan, "pos") || !hasPlanFeature(plan, "billing")))) {
    throw new SalesRequestError("An active POS, orders, and billing subscription is required.", 403);
  }
  return { cafeName: cafe.name as string, branchName: branch.name as string, userName: user.displayName as string };
}
