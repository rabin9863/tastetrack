import { Timestamp, type Firestore, type Transaction } from "firebase-admin/firestore";
import { analyticsCollections } from "@/config/analytics";
import { CUSTOMERS_COLLECTION } from "@/constants/firestore";
import { customerPhone } from "@/services/server/customerIdentity";
import { SalesRequestError } from "@/services/server/salesAccess";
import type { CustomerAnalyticsSummary, CanonicalCustomerActivity } from "@/types/analytics";

const customerLimit = 5_000;

export async function readCustomerCohort(transaction: Transaction, db: Firestore, cafeId: string, branchId: string) {
  const [profiles, customers] = await Promise.all([
    transaction.get(db.collection(CUSTOMERS_COLLECTION).where("cafeId", "==", cafeId)
      .select("name", "status", "phoneNumber", "normalizedPhone").limit(customerLimit + 1)),
    transaction.get(db.collection(analyticsCollections.customers).where("cafeId", "==", cafeId).where("branchId", "==", branchId).orderBy("totalSpentPaisa", "desc")
      .select("customerId", "lastVisitAt", "totalOrders", "totalVisits", "totalSpentPaisa").limit(customerLimit + 1)),
  ]);
  if (profiles.size > customerLimit || customers.size > customerLimit) {
    throw new SalesRequestError("This cafe exceeds the in-app customer analytics limit.", 409);
  }
  const byId = new Map(profiles.docs.map((doc) => [doc.id, doc.data()]));
  const phoneCounts = new Map<string, number>();
  for (const profile of byId.values()) {
    if (profile.status === "merged") continue;
    const phone = customerPhone(profile);
    if (phone) phoneCounts.set(phone, (phoneCounts.get(phone) ?? 0) + 1);
  }
  const rows: CanonicalCustomerActivity[] = [];
  const summary: CustomerAnalyticsSummary = { customerCount: 0, totalSpentPaisa: 0, visits: 0, returningCount: 0, unresolved: 0 };
  for (const aggregate of customers.docs) {
    const id = aggregate.get("customerId");
    const profile = byId.get(id);
    if (!profile || profile.status === "merged") continue;
    const phone = customerPhone(profile);
    if (phone && (phoneCounts.get(phone) ?? 0) > 1) {
      summary.unresolved++;
      continue;
    }
    const time = aggregate.get("lastVisitAt");
    const date = time instanceof Timestamp ? time.toDate() : typeof time === "string" ? new Date(time) : null;
    const lastVisitAt = date && Number.isFinite(date.getTime()) ? date.toISOString() : null;
    const totalOrders = aggregate.get("totalOrders");
    const totalVisits = aggregate.get("totalVisits");
    const totalSpentPaisa = aggregate.get("totalSpentPaisa");
    if (!Number.isSafeInteger(totalOrders) || totalOrders < 1 || !Number.isSafeInteger(totalVisits) || totalVisits < 1
      || !Number.isSafeInteger(totalSpentPaisa) || totalSpentPaisa < 0) continue;
    summary.customerCount++;
    summary.totalSpentPaisa += totalSpentPaisa;
    summary.visits += totalVisits;
    if (totalOrders > 1) summary.returningCount++;
    rows.push({ id, name: profile.name, lastVisitAt, totalOrders, totalVisits, totalSpentPaisa });
  }
  return { ...summary, rows };
}
