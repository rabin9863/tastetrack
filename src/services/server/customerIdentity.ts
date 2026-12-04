import { createHash } from "node:crypto";
import { FieldValue, type DocumentSnapshot, type Firestore, type Transaction } from "firebase-admin/firestore";
import { CUSTOMERS_COLLECTION } from "@/constants/firestore";
import { SalesRequestError } from "@/services/server/salesAccess";
import type { Customer } from "@/types/coreDomain";
import { normalizeNepalPhoneNumber } from "@/utils/phone";

export const customerIdentityScanLimit = 5000;
export const customerStatuses = ["active", "inactive"] as const;
export const duplicatePhoneMessage = "Multiple customer records share this mobile number. Ask a cafe owner or admin to merge them.";

export function customerPhone(data: Pick<Customer, "phoneNumber" | "normalizedPhone">) {
  const normalized = typeof data.normalizedPhone === "string" ? normalizeNepalPhoneNumber(data.normalizedPhone).normalized : null;
  return normalized ?? (typeof data.phoneNumber === "string" ? normalizeNepalPhoneNumber(data.phoneNumber).normalized : null);
}

export function phoneIndex(db: Firestore, cafeId: string, phone: string) {
  const key = createHash("sha256").update(JSON.stringify([cafeId, phone])).digest("hex");
  return db.collection("customerPhoneIndex").doc(key);
}

export function legacyPhoneValues(phone: string) {
  const national = phone.slice(4);
  return [phone, phone.slice(1), national, `0${national}`];
}

export function writePhoneIndex(transaction: Transaction, index: DocumentSnapshot, cafeId: string, phone: string, customerId: string) {
  const timestamp = FieldValue.serverTimestamp();
  transaction.set(index.ref, {
    cafeId, normalizedPhone: phone, customerId, createdAt: index.get("createdAt") ?? timestamp, updatedAt: timestamp,
  });
}

export function legacyCustomerPhones(db: Firestore, cafeId: string) {
  return db.collection(CUSTOMERS_COLLECTION).where("cafeId", "==", cafeId)
    .select("status", "phoneNumber", "normalizedPhone").limit(customerIdentityScanLimit + 1);
}

export function phoneLookupState(db: Firestore, cafeId: string) {
  return db.collection("customerIdentityState").doc(cafeId);
}

export function indexableCustomerPhone(data: Pick<Customer, "phoneNumber" | "normalizedPhone" | "status">) {
  const phone = customerPhone(data);
  return !phone || data.status === "merged" || (legacyPhoneValues(phone).includes(data.phoneNumber ?? "")
    && (data.status === "active" || data.status === "inactive"));
}

export function initializePhoneLookup(transaction: Transaction, state: DocumentSnapshot | null) {
  if (state) transaction.set(state.ref, { exactLookupReady: true, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
}

export async function readPhoneIdentity(transaction: Transaction, db: Firestore, cafeId: string, phone: string) {
  const customers = db.collection(CUSTOMERS_COLLECTION);
  const scoped = customers.where("cafeId", "==", cafeId);
  const [index, matches, state] = await Promise.all([
    transaction.get(phoneIndex(db, cafeId, phone)),
    transaction.get(scoped.where("status", "in", [...customerStatuses]).where("phoneNumber", "in", legacyPhoneValues(phone)).limit(2)),
    transaction.get(phoneLookupState(db, cafeId)),
  ]);
  const candidates = new Map<string, DocumentSnapshot>(matches.docs.filter((doc) => customerPhone(doc.data()) === phone)
    .map((doc) => [doc.id, doc]));
  let ready: DocumentSnapshot | null = null;
  if (state.get("exactLookupReady") !== true) {
    // Legacy profiles can predate the normalized field. Verify the cafe once before trusting exact stored values.
    const legacy = await transaction.get(legacyCustomerPhones(db, cafeId));
    if (legacy.size > customerIdentityScanLimit) throw new SalesRequestError("Finish the phone index migration for this cafe before using phone lookup.", 409);
    let indexable = true;
    for (const doc of legacy.docs) {
      const data = doc.data() as Customer;
      if (!indexableCustomerPhone(data)) indexable = false;
      if (data.status !== "merged" && customerPhone(data) === phone && !candidates.has(doc.id)) {
        candidates.set(doc.id, doc);
      }
    }
    if (indexable) ready = state;
  }
  if (index.exists) {
    const id = index.get("customerId");
    const stored = typeof id === "string" && id && !id.includes("/") ? await transaction.get(customers.doc(id)) : null;
    const data = stored?.data() as Customer | undefined;
    if (index.get("cafeId") !== cafeId || index.get("normalizedPhone") !== phone
      || data?.cafeId !== cafeId || data.status === "merged" || customerPhone(data) !== phone) {
      throw new SalesRequestError("This phone index needs reconciliation by a cafe owner or admin.", 409);
    }
    if (stored) candidates.set(stored.id, stored);
  }
  const match = candidates.size === 1 ? [...candidates.values()][0] : null;
  const customer = match && !match.get("name") ? await transaction.get(match.ref) : match;
  return { index, customer, duplicate: candidates.size > 1, ready };
}

export function initialCustomer(cafeId: string, contact: {
  name: string; phoneNumber: string | null; email: string | null; notes?: string | null;
}) {
  const timestamp = FieldValue.serverTimestamp();
  return {
    ...contact, normalizedPhone: contact.phoneNumber, notes: contact.notes ?? null, cafeId,
    userId: null, status: "active", loyaltyPoints: 0, totalOrders: 0, totalVisits: 0,
    totalSpentNpr: 0, averageOrderValueNpr: 0, firstVisitAt: null, lastVisitAt: null, createdAt: timestamp, updatedAt: timestamp,
  };
}

export async function resolveCustomer(transaction: Transaction, db: Firestore, cafeId: string, customerId: string) {
  const seen = new Set<string>();
  let id = customerId;
  while (id && !id.includes("/") && !seen.has(id) && seen.size < 25) {
    seen.add(id);
    const ref = db.collection(CUSTOMERS_COLLECTION).doc(id);
    const customer = (await transaction.get(ref)).data() as Customer | undefined;
    if (customer?.cafeId !== cafeId) return null;
    if (customer.status !== "merged") return { ref, customer };
    id = customer.mergedIntoCustomerId ?? "";
  }
  return null;
}

export function publicCustomer(doc: DocumentSnapshot): Customer {
  const data = doc.data() as Customer;
  return { ...data, id: doc.id, firstVisitAt: customerDate(data.firstVisitAt), lastVisitAt: customerDate(data.lastVisitAt),
    createdAt: customerDate(data.createdAt), updatedAt: customerDate(data.updatedAt), mergedAt: customerDate(data.mergedAt) };
}

function customerDate(value?: Customer["createdAt"]) {
  if (!value || typeof value === "string") return value ?? null;
  const date = value instanceof Date ? value : typeof value.toDate === "function" ? value.toDate() : null;
  return date && Number.isFinite(date.getTime()) ? date.toISOString() : null;
}
