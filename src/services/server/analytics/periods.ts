import type { Firestore, Query, Transaction } from "firebase-admin/firestore";
import { analyticsCollections } from "@/config/analytics";
import { authorizeAnalyticsRead, salesId, SalesRequestError } from "@/services/server/salesAccess";
import type { AnalyticsRecords } from "@/types/analytics";
import { historyStart, validateAnalyticsRange, wholeMonths, type AnalyticsRange } from "@/utils/analyticsView";
import { reconcileSaleCosts, type CostRollup } from "@/utils/financialReconciliation";
import { nepalDateInput } from "@/utils/nepalDate";

const rowLimit = 3_000;

export function analyticsDateQuery(query: Query, field: string, range: AnalyticsRange, ascending = false) {
  return query.where(field, ">=", range.from).where(field, "<=", range.through).orderBy(field, ascending ? "asc" : "desc");
}

export function dailyCostQuery(query: Query, range: AnalyticsRange) {
  return analyticsDateQuery(query.where("periodType", "==", "daily"), "periodKey", range)
    .select("periodKey", "branchId", "revenuePaisa", "estimatedFoodCostPaisa", "unknownCostUnits");
}

async function readRows<T>(transaction: Transaction, query: Query) {
  const result = await transaction.get(query.limit(rowLimit + 1));
  if (result.size > rowLimit) throw new SalesRequestError("Choose a shorter period or a single branch to view these analytics.", 409);
  return result.docs.map((doc) => doc.data() as T);
}

export async function readAnalyticsPeriod(db: Firestore, uid: string, body: unknown) {
  const input = body as { cafeId?: unknown; branchId?: unknown; kind?: unknown; from?: unknown; through?: unknown } | null;
  const cafeId = salesId(input?.cafeId);
  const branchId = input?.branchId == null ? null : salesId(input.branchId);
  const kind = input?.kind;
  if (kind !== "daily" && kind !== "monthly" && kind !== "hourly" && kind !== "profit") {
    throw new SalesRequestError("Choose an available analytics report.");
  }
  if (typeof input?.from !== "string" || typeof input.through !== "string") throw new SalesRequestError("Enter both dates.");
  const range = { from: input.from, through: input.through };
  return db.runTransaction(async (transaction) => {
    const plan = await authorizeAnalyticsRead(transaction, db, uid, cafeId, branchId, kind);
    const today = nepalDateInput(new Date());
    const issue = validateAnalyticsRange(range, today, historyStart(today, plan.limits.analyticsHistoryMonths));
    if (issue) throw new SalesRequestError(issue);
    const scoped = (collection: string) => {
      const query = db.collection(collection).where("cafeId", "==", cafeId);
      return branchId ? query.where("branchId", "==", branchId) : query;
    };
    if (kind === "monthly") {
      if (!wholeMonths(range)) throw new SalesRequestError("Monthly analytics require whole months.");
      return readRows<AnalyticsRecords["monthly"]>(transaction, analyticsDateQuery(scoped(analyticsCollections.monthly), "businessMonth",
        { from: range.from.slice(0, 7), through: range.through.slice(0, 7) }));
    }
    if (kind === "hourly") {
      if (range.from !== range.through) throw new SalesRequestError("Choose one day for hourly sales.");
      return readRows<AnalyticsRecords["hourly"]>(transaction, analyticsDateQuery(scoped(analyticsCollections.hourly), "hourKey",
        { from: range.from + "T00", through: range.through + "T23" }));
    }
    const daily = analyticsDateQuery(scoped(analyticsCollections.daily), "businessDate", range);
    if (kind === "daily") return readRows<AnalyticsRecords["daily"]>(transaction, daily);
    const [sales, costs] = await Promise.all([
      readRows<AnalyticsRecords["daily"]>(transaction, daily.select("businessDate", "branchId", "orderCount", "itemQuantity", "netSalesPaisa")),
      readRows<CostRollup>(transaction, dailyCostQuery(scoped(analyticsCollections.profit), range)),
    ]);
    return {
      netSalesPaisa: sales.reduce((total, row) => total + row.netSalesPaisa, 0),
      hasSales: sales.some(({ orderCount }) => orderCount > 0),
      cost: reconcileSaleCosts(sales, costs),
    };
  }, { readOnly: true });
}
