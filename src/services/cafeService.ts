import {
  collection, doc, getDocFromServer, getDocsFromServer,
  onSnapshot, query, runTransaction, serverTimestamp, where,
} from "firebase/firestore";
import { isBranchRestricted } from "@/config/roles";
import { getPlan, trialDays, type PlanId } from "@/config/plans";
import {
  BRANCHES_COLLECTION, CAFES_COLLECTION, CAFE_MEMBERSHIPS_COLLECTION,
  SUBSCRIPTIONS_COLLECTION, WORKSPACE_READ_LIMIT, membershipId,
} from "@/constants/firestore";
import { auth, db } from "@/lib/firebase/config";
import { submitCoreMutation } from "@/services/coreMutations";
import { readDocument } from "@/services/userService";
import type { Branch, Cafe, CafeMembership, FirestoreDate, Subscription } from "@/types";
import { CoreValidationError, optionalEmail, optionalPhone, optionalText, requiredText } from "@/utils/coreValidation";

export const DEFAULT_BRANCH_NAME = "Main Branch";

export interface CafeDraft {
  name: string;
  phone: string;
  email: string;
  address: string;
  province: string;
  district: string;
  municipality: string;
  businessType: string;
  primaryBranchName: string;
  planId: PlanId;
}

export function cafeOnboardingName(value: string, label: string) {
  const name = requiredText(value, label, 100);
  if (name.length < 2) throw new CoreValidationError(`Enter at least two characters for ${label}.`);
  return name;
}

export async function onboardCafe(uid: string, draft: CafeDraft) {
  const plan = getPlan(draft.planId);
  if (!plan?.isPublic || plan.status !== "active") throw new CoreValidationError("Choose an available plan.");
  const name = cafeOnboardingName(draft.name, "the cafe name");
  const branchName = cafeOnboardingName(draft.primaryBranchName, "the primary branch name");
  const phone = optionalPhone(draft.phone);
  const email = optionalEmail(draft.email);
  const location = {
    address: optionalText(draft.address, "an address", 250),
    province: optionalText(draft.province, "a province", 60),
    district: optionalText(draft.district, "a district", 100),
  };
  const municipality = optionalText(draft.municipality, "a municipality", 100);
  const businessType = optionalText(draft.businessType, "a business type", 60);

  const cafe = doc(db, CAFES_COLLECTION, uid);
  await runTransaction(db, async (transaction) => {
    const existing = await transaction.get(cafe);
    if (existing.exists()) {
      if (existing.data().ownerUserId !== uid) throw new Error("Workspace unavailable");
      return;
    }

    const timestamps = { createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    transaction.set(cafe, {
      name, ownerUserId: uid, status: "pending",
      phone, email, ...location,
      municipality, businessType, ...timestamps,
    });
    transaction.set(doc(db, BRANCHES_COLLECTION, uid), {
      cafeId: uid, name: branchName,
      phone, ...location, status: "active", isPrimary: true, ...timestamps,
    });
    transaction.set(doc(db, CAFE_MEMBERSHIPS_COLLECTION, membershipId(uid, uid)), {
      cafeId: uid, userId: uid, role: "cafe_owner", status: "active", branchIds: [uid], ...timestamps,
    });
    transaction.set(doc(db, SUBSCRIPTIONS_COLLECTION, uid), {
      cafeId: uid, planId: plan.id, priceNpr: plan.monthlyPriceNpr, status: "trial",
      startDate: serverTimestamp(), ...timestamps,
    });
  });
  return uid;
}

export async function readCafe(cafeId: string) {
  return readDocument<Cafe>(await getDocFromServer(doc(db, CAFES_COLLECTION, cafeId)));
}

export async function readSubscription(cafeId: string) {
  return readDocument<Subscription>(await getDocFromServer(doc(db, SUBSCRIPTIONS_COLLECTION, cafeId)));
}

export function observeSubscription(cafeId: string, receive: (subscription: Subscription | null) => void, fail: (error: Error) => void) {
  return onSnapshot(doc(db, SUBSCRIPTIONS_COLLECTION, cafeId), { includeMetadataChanges: true }, (snapshot) => {
    if (!snapshot.metadata.fromCache) receive(readDocument<Subscription>(snapshot));
  }, fail);
}

export async function readBranches(cafeId: string, membership?: CafeMembership) {
  if (membership && isBranchRestricted(membership)) {
    const ids = [...new Set(membership.branchIds ?? [])].slice(0, WORKSPACE_READ_LIMIT);
    const branches = await Promise.all(ids.map(async (id) =>
      readDocument<Branch>(await getDocFromServer(doc(db, BRANCHES_COLLECTION, id))),
    ));
    return branches.filter((branch): branch is Branch => branch?.cafeId === cafeId);
  }

  const branches = await getDocsFromServer(query(
    collection(db, BRANCHES_COLLECTION), where("cafeId", "==", cafeId),
  ));
  return branches.docs.map((branch) => ({ ...branch.data(), id: branch.id }) as Branch);
}

export function readUsage(cafeId: string) {
  return submitCoreMutation<{ branches: number; staff: number; activeEmployees: number }>(
    auth.currentUser?.uid ?? "", "/api/workspace-usage", { cafeId },
  );
}

export function toDate(value?: FirestoreDate) {
  if (!value) return null;
  const date = typeof value === "string" ? new Date(value) : value instanceof Date ? value : value.toDate();
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value?: FirestoreDate) {
  const date = toDate(value);
  return date ? new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kathmandu",
  }).format(date) : "—";
}

export function trialEnd(subscription: Subscription) {
  const explicit = toDate(subscription.trialEndsAt);
  if (explicit) return explicit;
  const start = toDate(subscription.startDate);
  return start ? new Date(start.getTime() + trialDays * 86_400_000) : null;
}
