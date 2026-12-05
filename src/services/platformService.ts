import {
  collection, doc, documentId, getCountFromServer, getDocFromServer, getDocsFromServer, limit, orderBy,
  query, serverTimestamp, startAfter, updateDoc, where,
  type DocumentData, type QueryDocumentSnapshot,
} from "firebase/firestore";
import { planIds, plans, type PlanId } from "@/config/plans";
import { CAFES_COLLECTION, SUBSCRIPTIONS_COLLECTION, USERS_COLLECTION } from "@/constants/firestore";
import { db } from "@/lib/firebase/config";
import { readCafe, readSubscription } from "@/services/cafeService";
import type { Cafe, Subscription, UserProfile } from "@/types";

type Cursor = QueryDocumentSnapshot<DocumentData>;
export type DirectoryMode = "cafes" | "subscriptions";
export interface DirectoryRow {
  id: string;
  cafe: Cafe | null;
  subscription: Subscription | null;
  owner: UserProfile | null;
}

const pageSize = 15;
const cafes = collection(db, CAFES_COLLECTION);
const subscriptions = collection(db, SUBSCRIPTIONS_COLLECTION);

export async function readOwner(uid: string) {
  const record = await getDocFromServer(doc(db, USERS_COLLECTION, uid));
  return record.exists() ? { ...record.data(), uid } as UserProfile : null;
}

export async function readDirectoryPage(mode: DirectoryMode, cursor: Cursor | null, status = "", search = "") {
  if (mode === "subscriptions" && search) {
    if (search === "." || search === ".." || search.includes("/")) return { rows: [], next: null };
    const subscription = await readSubscription(search);
    if (!subscription || (status && subscription.status !== status)) return { rows: [], next: null };
    return { rows: [{ id: subscription.id, subscription, cafe: await readCafe(subscription.cafeId), owner: null }], next: null };
  }
  const records = await getDocsFromServer(query(
    mode === "cafes" ? cafes : subscriptions,
    ...(status ? [where("status", "==", status)] : []),
    ...(mode === "cafes" && search
      ? [where("name", ">=", search), where("name", "<=", `${search}\uf8ff`), orderBy("name")]
      : [status ? orderBy(documentId()) : orderBy("createdAt", "desc")]),
    ...(cursor ? [startAfter(cursor)] : []), limit(pageSize + 1),
  ));
  const page = records.docs.slice(0, pageSize);
  const owners = new Map<string, ReturnType<typeof readOwner>>();
  const rows = await Promise.all(page.map(async (record): Promise<DirectoryRow> => {
    const data = { ...record.data(), id: record.id };
    if (mode === "subscriptions") {
      const subscription = data as Subscription;
      return { id: record.id, cafe: await readCafe(subscription.cafeId), subscription, owner: null };
    }

    const cafe = data as Cafe;
    const ownerRead = cafe.ownerUserId ? owners.get(cafe.ownerUserId) ?? readOwner(cafe.ownerUserId) : null;
    if (ownerRead) owners.set(cafe.ownerUserId, ownerRead);
    const [owner, subscription] = await Promise.all([ownerRead, readSubscription(cafe.id)]);
    return { id: record.id, cafe, subscription, owner };
  }));
  return { rows, next: records.size > pageSize ? page[page.length - 1] : null };
}

export async function setCafeStatus(id: string, status: "active" | "suspended") {
  await updateDoc(doc(cafes, id), { status, updatedAt: serverTimestamp() });
}

export async function setSubscriptionStatus(id: string, status: "active" | "suspended") {
  await updateDoc(doc(subscriptions, id), { status, updatedAt: serverTimestamp() });
}

export async function changeSubscriptionPlan(id: string, planId: PlanId) {
  await updateDoc(doc(subscriptions, id), {
    planId, priceNpr: plans[planId].monthlyPriceNpr, updatedAt: serverTimestamp(),
  });
}

export async function readPlatformOverview() {
  const [registered, active, trials, pending, suspended, recent, distribution] = await Promise.all([
    getCountFromServer(cafes),
    getCountFromServer(query(subscriptions, where("status", "==", "active"))),
    getCountFromServer(query(subscriptions, where("status", "==", "trial"))),
    getCountFromServer(query(cafes, where("status", "==", "pending"))),
    getCountFromServer(query(cafes, where("status", "==", "suspended"))),
    getDocsFromServer(query(cafes, orderBy("createdAt", "desc"), limit(5))),
    Promise.all(planIds.map(async (id) => ({
      plan: plans[id],
      count: (await getCountFromServer(query(subscriptions, where("planId", "==", id)))).data().count,
    }))),
  ]);
  return {
    registered: registered.data().count, active: active.data().count, trials: trials.data().count,
    pending: pending.data().count, suspended: suspended.data().count, distribution,
    recent: recent.docs.map((cafe) => ({ ...cafe.data(), id: cafe.id }) as Cafe),
  };
}
