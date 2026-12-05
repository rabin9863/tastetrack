import type { Firestore, Transaction } from "firebase-admin/firestore";
import { ANALYTICS_PRODUCT_DAYS, analyticsCollections } from "@/config/analytics";
import { hasPlanFeature } from "@/config/plans";
import { hasPermission } from "@/config/roles";
import { BILLS_COLLECTION, CUSTOMERS_COLLECTION } from "@/constants/firestore";
import { authorizePerformanceRead, salesId, SalesRequestError } from "@/services/server/salesAccess";
import type { DailyAnalytics, HourlyAnalytics, ProfitAnalytics, SalesTotals } from "@/types/analytics";
import type { BusinessPerformanceReport, PerformancePoint, PerformanceTotals } from "@/types/businessPerformance";
import { historyStart, shiftAnalyticsDay, sumSales, type AnalyticsRange } from "@/utils/analyticsView";
import { performanceGranularity, performancePeriods, performancePresets, performanceWeekStart, validatePerformanceRange,
  type PerformanceGranularity, type PerformancePreset } from "@/utils/businessPerformance";
import { nepalBusinessPeriod, nepalDateInput, nepalStartOfDay } from "@/utils/nepalDate";
import { nprToPaisa } from "@/utils/saleMath";
import { expenseLedger, expenseLedgerTotal } from "./expenseLedger";

const productDayLimit = 6_000;
const customerBillLimit = 1_000;

function scope(db: Firestore, collection: string, cafeId: string, branch: string | null) {
  const query = db.collection(collection).where("cafeId", "==", cafeId);
  return branch ? query.where("branchId", "==", branch) : query;
}

function dateQuery(query: FirebaseFirestore.Query, field: string, range: AnalyticsRange, ascending = false) {
  return query.where(field, ">=", range.from).where(field, "<=", range.through).orderBy(field, ascending ? "asc" : "desc");
}

function timestampQuery(query: FirebaseFirestore.Query, field: string, range: AnalyticsRange, ascending = false) {
  return query.where(field, ">=", nepalStartOfDay(range.from))
    .where(field, "<", nepalStartOfDay(shiftAnalyticsDay(range.through, 1))).orderBy(field, ascending ? "asc" : "desc");
}

function accumulate(map: Map<string, number>, key: string, amount: number) {
  map.set(key, (map.get(key) ?? 0) + amount);
}

function highest(map: Map<string, number>) {
  let result: { key: string; amount: number } | null = null;
  for (const [key, amount] of map) {
    if (amount > 0 && (!result || amount > result.amount || (amount === result.amount && key < result.key))) result = { key, amount };
  }
  return result;
}

function costCoverage(sales: DailyAnalytics[], profit: ProfitAnalytics[]) {
  const key = (branch: string | null, date: string) => JSON.stringify([branch, date]);
  const byDay = new Map(profit.map((row) => [key(row.branchId, row.periodKey), row]));
  const paid = sales.filter(({ orderCount }) => orderCount > 0);
  if (!paid.length) return null;
  let total = 0;
  for (const sale of paid) {
    const cost = byDay.get(key(sale.branchId, sale.businessDate));
    if (!cost || cost.revenuePaisa !== sale.netSalesPaisa || cost.unknownCostUnits !== 0
      || !Number.isSafeInteger(cost.estimatedFoodCostPaisa) || cost.estimatedFoodCostPaisa < 0 || !sale.itemQuantity) return null;
    total += cost.estimatedFoodCostPaisa;
  }
  return total;
}

function metrics(sales: SalesTotals, expensesPaisa: number, cost: number | null): PerformanceTotals {
  return {
    netSalesPaisa: sales.netSalesPaisa, expensesPaisa, netIncomePaisa: sales.netSalesPaisa - expensesPaisa,
    orders: sales.orderCount, averageOrderPaisa: sales.orderCount ? Math.round(sales.netSalesPaisa / sales.orderCount) : 0,
    cogsPaisa: cost, grossProfitPaisa: cost === null ? null : sales.netSalesPaisa - cost,
  };
}

async function topProduct(transaction: Transaction, query: FirebaseFirestore.Query, daily: DailyAnalytics[]) {
  const products = await transaction.get(query.select("menuItemId", "name", "units", "revenuePaisa", "branchId", "businessDate").limit(productDayLimit + 1));
  if (products.size > productDayLimit) return null;
  const amounts = new Map<string, { name: string; units: number; revenue: number }>();
  const days = new Map<string, number>();
  const key = (branch: string | null, date: string) => JSON.stringify([branch, date]);
  for (const row of products.docs) {
    const id = row.get("menuItemId") as string;
    const units = row.get("units") as number;
    const product = amounts.get(id) ?? { name: row.get("name"), units: 0, revenue: 0 };
    product.units += units;
    product.revenue += row.get("revenuePaisa") ?? 0;
    amounts.set(id, product);
    accumulate(days, key(row.get("branchId"), row.get("businessDate")), units);
  }
  for (const row of daily) {
    const day = key(row.branchId, row.businessDate);
    if ((days.get(day) ?? 0) !== row.itemQuantity) return null;
    days.delete(day);
  }
  if (days.size) return null;
  const top = [...amounts.values()].sort((a, b) => b.units - a.units || b.revenue - a.revenue || a.name.localeCompare(b.name))[0];
  return top ? { name: top.name, units: top.units } : null;
}

async function topCustomer(transaction: Transaction, db: Firestore, cafeId: string, query: FirebaseFirestore.Query, sales: SalesTotals) {
  const bills = await transaction.get(query.select("customerId", "paymentStatus", "totalNpr").limit(customerBillLimit + 1));
  if (bills.size > customerBillLimit) return null;
  const amounts = new Map<string, number>();
  const linked = bills.docs.filter((bill) => bill.get("paymentStatus") === "paid" && typeof bill.get("customerId") === "string");
  if (linked.length !== sales.customerLinkedOrderCount) return null;
  for (const bill of linked) accumulate(amounts, bill.get("customerId"), nprToPaisa(bill.get("totalNpr")));
  const profiles = db.collection(CUSTOMERS_COLLECTION);
  const mask = { fieldMask: ["cafeId", "name", "status", "mergedIntoCustomerId"] };
  const byId = new Map((await transaction.getAll(...[...amounts.keys()].map((id) => profiles.doc(id)), mask))
    .filter((profile) => profile.get("cafeId") === cafeId).map((profile) => [profile.id, profile]));
  const missing = [...new Set([...byId.values()].flatMap((profile) => {
    const target = profile.get("mergedIntoCustomerId");
    return profile.get("status") === "merged" && typeof target === "string" && !byId.has(target) ? [target] : [];
  }))];
  if (missing.length) {
    const canonicals = await transaction.getAll(...missing.map((id) => profiles.doc(id)), mask);
    for (const profile of canonicals) if (profile.get("cafeId") === cafeId) byId.set(profile.id, profile);
  }
  const canonical = new Map<string, number>();
  for (const [id, amount] of amounts) {
    const original = byId.get(id);
    const profile = original?.get("status") === "merged" ? byId.get(original.get("mergedIntoCustomerId")) : original;
    if (profile && profile.get("status") !== "merged") accumulate(canonical, profile.id, amount);
  }
  const top = highest(canonical);
  return top ? { name: byId.get(top.key)!.get("name"), revenuePaisa: top.amount } : null;
}

function financialTrend(range: AnalyticsRange, granularity: PerformanceGranularity, daily: Map<string, number>,
  hourly: Map<string, number>, expenseDays: Map<string, number>, expenseHours: Map<string, number>) {
  const points = new Map<string, PerformancePoint>();
  function add(key: string, netSalesPaisa: number, expensesPaisa: number) {
    const point = points.get(key) ?? { key, netSalesPaisa: 0, expensesPaisa: 0, netIncomePaisa: 0 };
    point.netSalesPaisa += netSalesPaisa;
    point.expensesPaisa += expensesPaisa;
    point.netIncomePaisa = point.netSalesPaisa - point.expensesPaisa;
    points.set(key, point);
  }
  for (let date = range.from; date <= range.through; date = shiftAnalyticsDay(date, 1)) {
    if (granularity === "hourly") {
      const dateOnly = `${date}Tdate`;
      if (expenseHours.has(dateOnly)) add(dateOnly, 0, expenseHours.get(dateOnly)!);
      for (let hour = 0; hour < 24; hour++) {
        const key = `${date}T${String(hour).padStart(2, "0")}`;
        add(key, hourly.get(key) ?? 0, expenseHours.get(key) ?? 0);
      }
    } else {
      const week = granularity === "weekly" ? performanceWeekStart(date) : date;
      const key = granularity === "monthly" ? date.slice(0, 7) : week < range.from ? range.from : week;
      add(key, daily.get(date) ?? 0, expenseDays.get(date) ?? 0);
    }
  }
  return [...points.values()];
}

export async function readBusinessPerformance(db: Firestore, uid: string, body: unknown): Promise<BusinessPerformanceReport> {
  const input = body as { cafeId?: unknown; branchId?: unknown; preset?: unknown; from?: unknown; through?: unknown } | null;
  const cafeId = salesId(input?.cafeId);
  const branchId = input?.branchId == null ? null : salesId(input.branchId);
  if (typeof input?.preset !== "string" || !Object.hasOwn(performancePresets, input.preset)) {
    throw new SalesRequestError("Choose a business performance period.");
  }
  const preset = input.preset as PerformancePreset;
  const today = nepalDateInput(new Date());
  const custom = { from: typeof input.from === "string" ? input.from : "", through: typeof input.through === "string" ? input.through : "" };
  return db.runTransaction(async (transaction) => {
    const { role, plan } = await authorizePerformanceRead(transaction, db, uid, cafeId, branchId);
    const earliest = historyStart(today, plan.limits.analyticsHistoryMonths);
    if (preset === "custom") {
      const error = validatePerformanceRange(custom, today, earliest);
      if (error) throw new SalesRequestError(error);
    }
    const { range, previous } = performancePeriods(preset, today, custom);
    const effective = { from: earliest && earliest > range.from ? earliest : range.from, through: range.through };
    const previousRange = earliest && previous.from < earliest ? null : previous;
    let granularity = performanceGranularity(preset, range);
    if (effective.from > effective.through) {
      const sales = sumSales([]);
      return { range: null, previousRange: null, totals: metrics(sales, 0, null), previous: null, granularity, trend: [], sales,
        bestSales: null, highestExpense: null, bestProduct: null, topCustomer: null, dailyExpenseBuckets: false, reconciledHourly: true };
    }
    const scoped = (collection: string) => scope(db, collection, cafeId, branchId);
    const dailyQuery = (period: AnalyticsRange) => dateQuery(scoped(analyticsCollections.daily), "businessDate", period);
    const expenses = (period: AnalyticsRange) => expenseLedger(db, cafeId, branchId, period);
    const includeCost = hasPlanFeature(plan, "profitAnalytics") && hasPermission(role, "analytics:profit:view");
    const costs = (period: AnalyticsRange) => dateQuery(scoped(analyticsCollections.profit).where("periodType", "==", "daily"), "periodKey", period)
      .select("periodKey", "branchId", "revenuePaisa", "estimatedFoodCostPaisa", "unknownCostUnits");
    const [current, prior, spending, priorSpending, currentCost, priorCost, hours] = await Promise.all([
      transaction.get(dailyQuery(effective)),
      previousRange ? transaction.get(dailyQuery(previousRange)) : null,
      transaction.get(expenses(effective).select("expenseDate", "amountNpr")),
      previousRange ? expenseLedgerTotal(transaction, expenses(previousRange)) : null,
      includeCost ? transaction.get(costs(effective)) : null,
      includeCost && previousRange ? transaction.get(costs(previousRange)) : null,
      granularity === "hourly" ? transaction.get(dateQuery(scoped(analyticsCollections.hourly), "hourKey",
        { from: `${effective.from}T00`, through: `${effective.through}T23` }).select("businessDate", "hourKey", "netSalesPaisa", "orderCount")) : null,
    ]);

    const dailyRows = current.docs.map((doc) => doc.data() as DailyAnalytics);
    const priorRows = prior?.docs.map((doc) => doc.data() as DailyAnalytics) ?? [];
    const sales = sumSales(dailyRows);
    const daily = new Map<string, number>();
    const dailyOrders = new Map<string, number>();
    const hourly = new Map<string, number>();
    const hourDays = new Map<string, number>();
    const hourOrders = new Map<string, number>();
    const expenseDays = new Map<string, number>();
    const expenseHours = new Map<string, number>();
    for (const row of dailyRows) {
      accumulate(daily, row.businessDate, row.netSalesPaisa);
      accumulate(dailyOrders, row.businessDate, row.orderCount);
    }
    for (const doc of hours?.docs ?? []) {
      const row = doc.data() as HourlyAnalytics;
      accumulate(hourly, row.hourKey, row.netSalesPaisa);
      accumulate(hourDays, row.businessDate, row.netSalesPaisa);
      accumulate(hourOrders, row.businessDate, row.orderCount);
    }
    const reconciledHourly = !hours || [...new Set([...daily.keys(), ...hourDays.keys()])].every((date) =>
      (daily.get(date) ?? 0) === (hourDays.get(date) ?? 0) && (dailyOrders.get(date) ?? 0) === (hourOrders.get(date) ?? 0));
    if (!reconciledHourly) granularity = "daily";
    let totalExpense = 0;
    let dailyExpenseBuckets = false;
    for (const expense of spending.docs) {
      const date = expense.get("expenseDate").toDate() as Date;
      const { businessDate, hourKey } = nepalBusinessPeriod(date);
      const amount = nprToPaisa(expense.get("amountNpr"));
      totalExpense += amount;
      accumulate(expenseDays, businessDate, amount);
      if (granularity === "hourly") {
        const dayOnly = date.getTime() === nepalStartOfDay(businessDate).getTime();
        dailyExpenseBuckets ||= dayOnly;
        accumulate(expenseHours, dayOnly ? `${businessDate}Tdate` : hourKey, amount);
      }
    }

    const [bestProduct, customer] = await Promise.all([
      sales.itemQuantity > 0 && hasPlanFeature(plan, "productAnalytics") && hasPermission(role, "analytics:products:view")
        ? topProduct(transaction, dateQuery(scoped(ANALYTICS_PRODUCT_DAYS), "businessDate", effective, true), dailyRows) : null,
      sales.customerLinkedOrderCount > 0 && sales.orderCount <= customerBillLimit
        && hasPlanFeature(plan, "customerAnalytics") && hasPermission(role, "analytics:customers:view")
        ? topCustomer(transaction, db, cafeId, timestampQuery(scoped(BILLS_COLLECTION), "issuedAt", effective, true), sales) : null,
    ]);
    const peakSales = highest(granularity === "hourly" ? hourly : daily);
    const peakExpense = highest(expenseDays);
    return {
      range: effective, previousRange, sales, granularity, dailyExpenseBuckets, reconciledHourly,
      totals: metrics(sales, totalExpense, currentCost ? costCoverage(dailyRows, currentCost.docs.map((doc) => doc.data() as ProfitAnalytics)) : null),
      previous: previousRange ? metrics(sumSales(priorRows), priorSpending ?? 0,
        priorCost ? costCoverage(priorRows, priorCost.docs.map((doc) => doc.data() as ProfitAnalytics)) : null) : null,
      trend: financialTrend(effective, granularity, daily, hourly, expenseDays, expenseHours),
      bestSales: peakSales ? { key: peakSales.key, netSalesPaisa: peakSales.amount } : null,
      highestExpense: peakExpense ? { key: peakExpense.key, expensesPaisa: peakExpense.amount } : null,
      bestProduct, topCustomer: customer,
    };
  }, { readOnly: true }).catch((error: unknown) => {
    if (error instanceof SalesRequestError) throw error;
    if (error && typeof error === "object" && "code" in error && error.code === 9) {
      throw new SalesRequestError("A business performance index is missing or still building.", 409);
    }
    throw error;
  });
}
