import { AggregateField, type Firestore } from "firebase-admin/firestore";
import { analyticsCollections } from "@/config/analytics";
import { authorizeAnalyticsRead, salesId, SalesRequestError } from "@/services/server/salesAccess";

export async function readAnalyticsSummary(db: Firestore, uid: string, body: unknown) {
  const input = body as { cafeId?: unknown; branchId?: unknown; kind?: unknown } | null;
  const cafeId = salesId(input?.cafeId);
  const branchId = salesId(input?.branchId);
  const kind = input?.kind;
  if (kind !== "customers" && kind !== "inventory") throw new SalesRequestError("Choose an available analytics summary.");
  return db.runTransaction(async (transaction) => {
    await authorizeAnalyticsRead(transaction, db, uid, cafeId, branchId, kind);
    const scoped = db.collection(analyticsCollections[kind]).where("cafeId", "==", cafeId).where("branchId", "==", branchId);
    try {
      if (kind === "inventory") {
        const totals = await transaction.get(scoped.orderBy("wasteCostPaisa", "desc").aggregate({
          wasteCostPaisa: AggregateField.sum("wasteCostPaisa"),
        }));
        return totals.data();
      }
      const [totals, returning] = await Promise.all([
        transaction.get(scoped.orderBy("totalSpentPaisa", "desc").orderBy("totalVisits", "desc").aggregate({
          customerCount: AggregateField.count(), totalSpentPaisa: AggregateField.sum("totalSpentPaisa"),
          visits: AggregateField.sum("totalVisits"),
        })),
        transaction.get(scoped.where("totalOrders", ">=", 2).orderBy("totalOrders", "desc").count()),
      ]);
      return { ...totals.data(), returningCount: returning.data().count };
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === 9) {
        throw new SalesRequestError("The analytics index is missing or still building. Retry once it is ready.", 409);
      }
      if (process.env.NODE_ENV === "development") {
        console.warn("TasteTrack analytics summary read failed", kind, error && typeof error === "object" && "code" in error ? error.code : "unknown");
      }
      throw new SalesRequestError("The analytics summary couldn’t be read. Check your connection and retry.", 503);
    }
  }, { readOnly: true });
}
