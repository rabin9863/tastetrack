import { FieldValue, Timestamp, type DocumentSnapshot, type Firestore, type Transaction } from "firebase-admin/firestore";
import { analyticsCollections } from "@/config/analytics";
import { BILLS_COLLECTION, CUSTOMERS_COLLECTION } from "@/constants/firestore";
import { aggregateDocument } from "@/services/server/analytics/records";
import { customerIdentityScanLimit, customerPhone, indexableCustomerPhone, initializePhoneLookup, phoneIndex, phoneLookupState, publicCustomer, writePhoneIndex } from "@/services/server/customerIdentity";
import { authorizeCoreMutation, salesId, SalesRequestError } from "@/services/server/salesAccess";
import { optionalPhone } from "@/utils/coreValidation";
import { nepalDateInput } from "@/utils/nepalDate";
import { nprToPaisa } from "@/utils/saleMath";

const historyLimit = 1_500;
const identityLimit = 25;
const aggregateLimit = 300;

async function scanCustomers(transaction: Transaction, db: Firestore, cafeId: string) {
  const records = await transaction.get(db.collection(CUSTOMERS_COLLECTION).where("cafeId", "==", cafeId)
    .select("cafeId", "name", "phoneNumber", "normalizedPhone", "status", "email", "createdAt", "updatedAt",
      "totalOrders", "totalVisits", "totalSpentNpr", "firstVisitAt", "lastVisitAt", "mergedCustomerIds", "userId")
    .limit(customerIdentityScanLimit + 1));
  if (records.size > customerIdentityScanLimit) throw new SalesRequestError("This cafe exceeds the in-app identity review limit. Contact support for a paged migration.", 409);
  const groups = new Map<string, DocumentSnapshot[]>();
  let invalidPhones = 0;
  for (const doc of records.docs) {
    if (doc.get("status") === "merged") continue;
    const phone = customerPhone(doc.data());
    if (!phone) {
      if (doc.get("phoneNumber") || doc.get("normalizedPhone")) invalidPhones++;
      continue;
    }
    const group = groups.get(phone) ?? [];
    group.push(doc);
    groups.set(phone, group);
  }
  return { groups, invalidPhones };
}

function matchingIndex(index: DocumentSnapshot, cafeId: string, phone: string, ids: string[]) {
  return !index.exists || (index.get("cafeId") === cafeId && index.get("normalizedPhone") === phone && ids.includes(index.get("customerId")));
}

export async function remediationRequest(db: Firestore, uid: string, body: unknown) {
  const input = body as Record<string, unknown> | null;
  const cafeId = salesId(input?.cafeId);
  const action = input?.action;
  if (action === "merge") {
    const canonicalId = salesId(input?.canonicalId);
    const phone = typeof input?.phone === "string" ? optionalPhone(input.phone) : null;
    const selected = input?.customerIds;
    if (!phone || !Array.isArray(selected) || selected.length < 2 || selected.length > identityLimit) {
      throw new SalesRequestError("Review the phone and customer group before merging.");
    }
    const expected = new Set(selected.map(salesId));
    if (!expected.has(canonicalId) || expected.size !== selected.length) {
      throw new SalesRequestError("Choose one of the reviewed profiles as the canonical customer.");
    }
    return mergeCustomers(db, uid, cafeId, canonicalId, phone, expected);
  }
  if (action !== "review" && action !== "backfill") throw new SalesRequestError("Choose an identity review action.");
  return db.runTransaction(async (transaction) => {
    const actor = await authorizeCoreMutation(transaction, db, uid, cafeId, "customers:manage", "customers");
    if (actor.branchRestricted) throw new SalesRequestError("Customer history reconciliation requires cafe-wide access.", 403);
    const { groups, invalidPhones } = await scanCustomers(transaction, db, cafeId);
    const duplicates = [...groups].filter(([, docs]) => docs.length > 1).sort(([a], [b]) => a.localeCompare(b));
    if (action === "review") {
      return { duplicateCount: duplicates.length, invalidPhones, groups: duplicates.slice(0, 100).map(([phone, docs]) => ({
        phone, customers: docs.map(publicCustomer),
      })) };
    }

    const after = typeof input?.after === "string" ? input.after : "";
    const unique = [...groups].filter(([phone, docs]) => phone > after && docs.length === 1).sort(([a], [b]) => a.localeCompare(b));
    const page = unique.slice(0, 200);
    const [state, ...indexes] = await transaction.getAll(phoneLookupState(db, cafeId), ...page.map(([phone]) => phoneIndex(db, cafeId, phone)));
    const corrected = new Set<string>();
    let indexed = 0;
    const conflictingPhones: string[] = [];
    for (const [i, [phone, [doc]]] of page.entries()) {
      const index = indexes[i];
      if (!matchingIndex(index, cafeId, phone, [doc.id])) {
        conflictingPhones.push(phone);
        continue;
      }
      if (!index.exists) {
        writePhoneIndex(transaction, index, cafeId, phone, doc.id);
        indexed++;
      }
      if (doc.get("phoneNumber") !== phone || doc.get("normalizedPhone") !== phone) {
        transaction.update(doc.ref, { phoneNumber: phone, normalizedPhone: phone, updatedAt: FieldValue.serverTimestamp() });
        if (doc.get("status") === "active" || doc.get("status") === "inactive") corrected.add(doc.id);
      }
    }
    const indexable = [...groups.values()].every((docs) => docs.every((doc) => corrected.has(doc.id)
      || indexableCustomerPhone(doc.data() as Parameters<typeof indexableCustomerPhone>[0])));
    if (indexable && state.get("exactLookupReady") !== true) initializePhoneLookup(transaction, state);
    if (!indexable && state.get("exactLookupReady") === true) {
      transaction.set(state.ref, { exactLookupReady: false, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    }
    return { indexed, conflicts: conflictingPhones.length, conflictingPhones, duplicateCount: duplicates.length, invalidPhones, next: unique.length > page.length ? page.at(-1)![0] : null };
  }, action === "review" ? { readOnly: true } : undefined);
}

function paidHistory(rows: DocumentSnapshot[]) {
  const seen = new Set<string>();
  const byBranch = new Map<string, {
    totalOrders: number; totalVisits: number; totalSpentPaisa: number; totalDiscountReceivedPaisa: number;
    dineInOrders: number; takeawayOrders: number; firstVisitAt: Timestamp; lastVisitAt: Timestamp;
  }>();
  for (const bill of rows) {
    if (bill.get("paymentStatus") !== "paid") continue;
    const branch = bill.get("branchId");
    const time = bill.get("issuedAt");
    const total = bill.get("totalNpr");
    if (typeof branch !== "string" || !(time instanceof Timestamp) || !Number.isFinite(total) || total < 0) {
      throw new SalesRequestError("A paid bill is missing valid customer history fields. Correct the source before merging.", 409);
    }
    const orderId = bill.get("orderId") || bill.id;
    const external = bill.get("externalBillNumber");
    const key = JSON.stringify([branch, orderId]);
    const externalKey = external ? JSON.stringify([branch, nepalDateInput(time.toDate()), external]) : null;
    const duplicate = seen.has(key) || (externalKey && seen.has(externalKey));
    seen.add(key);
    if (externalKey) seen.add(externalKey);
    if (duplicate) continue;
    const totals = byBranch.get(branch) ?? {
      totalOrders: 0, totalVisits: 0, totalSpentPaisa: 0, totalDiscountReceivedPaisa: 0,
      dineInOrders: 0, takeawayOrders: 0, firstVisitAt: time, lastVisitAt: time,
    };
    totals.totalOrders++;
    totals.totalVisits++;
    totals.totalSpentPaisa += nprToPaisa(total);
    totals.totalDiscountReceivedPaisa += nprToPaisa(bill.get("discountNpr") ?? 0);
    if (bill.get("orderType") === "dine_in") totals.dineInOrders++;
    if (bill.get("orderType") === "takeaway") totals.takeawayOrders++;
    if (time.toMillis() < totals.firstVisitAt.toMillis()) totals.firstVisitAt = time;
    if (time.toMillis() > totals.lastVisitAt.toMillis()) totals.lastVisitAt = time;
    byBranch.set(branch, totals);
  }
  return byBranch;
}

async function mergeCustomers(db: Firestore, uid: string, cafeId: string, canonicalId: string, phone: string, expected: Set<string>) {
  return db.runTransaction(async (transaction) => {
    const actor = await authorizeCoreMutation(transaction, db, uid, cafeId, "customers:manage", "customers");
    if (actor.branchRestricted) throw new SalesRequestError("Customer history reconciliation requires cafe-wide access.", 403);
    const { groups } = await scanCustomers(transaction, db, cafeId);
    const profiles = groups.get(phone) ?? [];
    const canonical = profiles.find(({ id }) => id === canonicalId);
    if (canonical && profiles.length === 1) {
      const aliases = new Set<string>(canonical.get("mergedCustomerIds") ?? []);
      if ([...expected].every((id) => id === canonicalId || aliases.has(id))) return { canonicalId, alreadyMerged: true };
    }
    if (!canonical || profiles.length !== expected.size || profiles.some(({ id }) => !expected.has(id))) {
      throw new SalesRequestError("This duplicate group changed. Refresh the review before merging.", 409);
    }
    const linkedUserIds = new Set(profiles.map((profile) => profile.get("userId")).filter(Boolean));
    if (linkedUserIds.size > 1) throw new SalesRequestError("These profiles belong to different signed-in users. Resolve the account links before merging.", 409);
    const ids = [...new Set(profiles.flatMap((profile) => [profile.id, ...((profile.get("mergedCustomerIds") ?? []) as string[])]))];
    if (ids.length > identityLimit) throw new SalesRequestError("This group exceeds the in-app merge limit.", 409);
    const aliases = ids.filter((id) => id !== canonicalId);
    const previousAliases = ids.filter((id) => !profiles.some((profile) => profile.id === id));
    const [index, bills, aggregates, aliasDocs] = await Promise.all([
      transaction.get(phoneIndex(db, cafeId, phone)),
      transaction.get(db.collection(BILLS_COLLECTION).where("cafeId", "==", cafeId).where("customerId", "in", ids)
        .select("paymentStatus", "branchId", "issuedAt", "totalNpr", "discountNpr", "orderId", "externalBillNumber", "orderType").limit(historyLimit + 1)),
      transaction.get(db.collection(analyticsCollections.customers).where("cafeId", "==", cafeId).where("customerId", "in", ids).limit(aggregateLimit + 1)),
      previousAliases.length ? transaction.getAll(...previousAliases.map((id) => db.collection(CUSTOMERS_COLLECTION).doc(id))) : [],
    ]);
    if (!matchingIndex(index, cafeId, phone, profiles.map(({ id }) => id))
      || aliasDocs.some((doc) => doc.get("cafeId") !== cafeId || doc.get("status") !== "merged" || !ids.includes(doc.get("mergedIntoCustomerId")))) {
      throw new SalesRequestError("A conflicting phone index or alias needs manual review.", 409);
    }
    if (bills.size > historyLimit || aggregates.size > aggregateLimit) {
      throw new SalesRequestError("This group exceeds the in-app history limit. Contact support for a paged reconciliation.", 409);
    }

    const byBranch = paidHistory(bills.docs);
    const updatedAt = FieldValue.serverTimestamp();
    const mergedIds = new Set(aliases);
    for (const profile of [...profiles, ...aliasDocs]) {
      if (!mergedIds.has(profile.id)) continue;
      transaction.update(profile.ref, {
        status: "merged", mergedIntoCustomerId: canonicalId, updatedAt,
        ...(profile.get("status") === "merged" ? {} : { mergedAt: updatedAt, mergedByUserId: uid }),
      });
    }
    for (const row of aggregates.docs) {
      if (row.get("customerId") !== canonicalId || !byBranch.has(row.get("branchId"))) transaction.delete(row.ref);
    }
    const totals = [...byBranch.values()];
    for (const [branchId, stats] of byBranch) {
      const scope = { cafeId, branchId };
      transaction.set(aggregateDocument(db, "customers", scope, canonicalId), { ...scope, customerId: canonicalId, ...stats, updatedAt });
    }
    const totalOrders = totals.reduce((sum, row) => sum + row.totalOrders, 0);
    const totalSpentPaisa = totals.reduce((sum, row) => sum + row.totalSpentPaisa, 0);
    const first = totals.map((row) => row.firstVisitAt).sort((a, b) => a.toMillis() - b.toMillis());
    const last = totals.map((row) => row.lastVisitAt).sort((a, b) => a.toMillis() - b.toMillis());
    transaction.update(canonical.ref, {
      normalizedPhone: phone, phoneNumber: phone, status: profiles.some((p) => p.get("status") === "active") ? "active" : "inactive",
      userId: [...linkedUserIds][0] ?? null, mergedCustomerIds: aliases, totalOrders, totalVisits: totalOrders, totalSpentNpr: totalSpentPaisa / 100,
      averageOrderValueNpr: totalOrders ? Math.round(totalSpentPaisa / totalOrders) / 100 : 0,
      firstVisitAt: first[0] ?? null, lastVisitAt: last.at(-1) ?? null, updatedAt,
    });
    writePhoneIndex(transaction, index, cafeId, phone, canonicalId);
    return { canonicalId, merged: profiles.length - 1, rebuiltOrders: totalOrders };
  });
}
