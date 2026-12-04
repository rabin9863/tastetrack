import { FieldValue, type Firestore, type Transaction } from "firebase-admin/firestore";
import { advancedAnalyticsFeatures, ANALYTICS_PRODUCT_DAYS, analyticsCollections } from "@/config/analytics";
import { BILLS_COLLECTION } from "@/constants/firestore";
import { authorizeAnalyticsRead, salesId, SalesRequestError } from "@/services/server/salesAccess";
import type { Bill } from "@/types/sales";
import { classifyMenu, scoreRfm, type MenuEngineeringInput, type RfmInput } from "@/utils/advancedAnalytics";
import { historyStart, shiftAnalyticsDay, validateAnalyticsRange } from "@/utils/analyticsView";
import { nepalDateInput, nepalStartOfDay } from "@/utils/nepalDate";
import { nprToPaisa } from "@/utils/saleMath";
import { productDeltas } from "./checkout";
import { readCustomerCohort } from "./customerCohort";
import { aggregateDocument, productDayDocument } from "./records";

const productDayLimit = 6_000;
const rebuildBillLimit = 400;
const rebuildProductLimit = 400;

function scoped(db: Firestore, collection: string, cafeId: string, branchId: string) {
  return db.collection(collection).where("cafeId", "==", cafeId).where("branchId", "==", branchId);
}

async function readRfm(transaction: Transaction, db: Firestore, cafeId: string, branchId: string, businessDate: string) {
  const cohort = await readCustomerCohort(transaction, db, cafeId, branchId);
  const rows: RfmInput[] = cohort.rows.flatMap(({ id, name, totalOrders, totalSpentPaisa, lastVisitAt }) => {
    if (!lastVisitAt) return [];
    const lastVisit = nepalDateInput(new Date(lastVisitAt));
    return lastVisit <= businessDate ? [{ id, name, lastVisit, orders: totalOrders, spendPaisa: totalSpentPaisa }] : [];
  });
  return { rows: scoreRfm(rows, businessDate), unresolved: cohort.unresolved, businessDate };
}

async function readMenu(transaction: Transaction, db: Firestore, cafeId: string, branchId: string, from: string, through: string) {
  const [products, sales] = await Promise.all([
    transaction.get(scoped(db, ANALYTICS_PRODUCT_DAYS, cafeId, branchId)
      .where("businessDate", ">=", from).where("businessDate", "<=", through).orderBy("businessDate").limit(productDayLimit + 1)),
    // An unordered date range defaults to ascending. The daily totals index is descending.
    transaction.get(scoped(db, analyticsCollections.daily, cafeId, branchId)
      .where("businessDate", ">=", from).where("businessDate", "<=", through)
      .orderBy("businessDate", "desc").select("businessDate", "itemQuantity")),
  ]);
  if (products.size > productDayLimit) throw new SalesRequestError("Choose a shorter date range to analyze these products.", 409);
  const totals = new Map<string, MenuEngineeringInput>();
  const unitsByDay = new Map<string, number>();
  for (const row of products.docs) {
    const id = row.get("menuItemId");
    const units = row.get("units");
    const date = row.get("businessDate");
    const product = totals.get(id) ?? { id, name: row.get("name"), units: 0, revenuePaisa: 0, costPaisa: 0, unknownCostUnits: 0 };
    product.name = row.get("name");
    product.units += units;
    product.revenuePaisa += row.get("revenuePaisa");
    product.costPaisa += row.get("costPaisa");
    product.unknownCostUnits += row.get("unknownCostUnits");
    totals.set(id, product);
    unitsByDay.set(date, (unitsByDay.get(date) ?? 0) + units);
  }
  const expected = new Map<string, number>(sales.docs.map((doc) => [doc.get("businessDate"), doc.get("itemQuantity") ?? 0]));
  const dates = [...new Set([...expected.keys(), ...unitsByDay.keys()])];
  const missingDays = dates.filter((date) => (unitsByDay.get(date) ?? 0) !== (expected.get(date) ?? 0)).sort();
  return { ...classifyMenu([...totals.values()], !missingDays.length), missingDays };
}

async function rebuildMenuDay(transaction: Transaction, db: Firestore, cafeId: string, branchId: string, businessDate: string) {
  const start = nepalStartOfDay(businessDate);
  const end = nepalStartOfDay(shiftAnalyticsDay(businessDate, 1));
  const scope = { cafeId, branchId };
  const [sales, products, daily] = await Promise.all([
    transaction.get(scoped(db, BILLS_COLLECTION, cafeId, branchId).where("issuedAt", ">=", start).where("issuedAt", "<", end)
      .select("issuedAt", "paymentStatus", "items", "subtotalNpr", "discountNpr").limit(rebuildBillLimit + 1)),
    transaction.get(scoped(db, ANALYTICS_PRODUCT_DAYS, cafeId, branchId).where("businessDate", "==", businessDate).limit(rebuildProductLimit + 1)),
    transaction.get(aggregateDocument(db, "daily", scope, businessDate)),
  ]);
  if (sales.size > rebuildBillLimit || products.size > rebuildProductLimit) {
    throw new SalesRequestError("This day exceeds the in-app product backfill limit.", 409);
  }
  const totals = new Map<string, MenuEngineeringInput>();
  let soldUnits = 0;
  for (const record of sales.docs) {
    const bill = record.data() as Bill;
    if (bill.paymentStatus !== "paid") continue;
    for (const line of productDeltas(bill.items, nprToPaisa(bill.subtotalNpr), nprToPaisa(bill.discountNpr))) {
      const { menuItemId: id, quantity, name } = line.item;
      const product = totals.get(id) ?? { id, name, units: 0, revenuePaisa: 0, costPaisa: 0, unknownCostUnits: 0 };
      product.name = name;
      product.units += quantity;
      product.revenuePaisa += line.revenue;
      product.costPaisa += line.cost;
      product.unknownCostUnits += line.unknownCost;
      totals.set(id, product);
      soldUnits += quantity;
    }
  }
  const stale = products.docs.filter((row) => !totals.has(row.get("menuItemId")));
  if (totals.size + stale.length > rebuildProductLimit || soldUnits !== (daily.get("itemQuantity") ?? 0)) {
    throw new SalesRequestError("Paid bill items could not be reconciled to the daily sales total. Product history was left unchanged.", 409);
  }
  for (const row of stale) transaction.delete(row.ref);
  for (const { id, ...product } of totals.values()) {
    transaction.set(productDayDocument(db, scope, businessDate, id), {
      ...scope, businessDate, menuItemId: id, ...product, updatedAt: FieldValue.serverTimestamp(),
    });
  }
  return { businessDate, products: totals.size };
}

export async function advancedAnalyticsRequest(db: Firestore, uid: string, body: unknown) {
  const input = body as { cafeId?: unknown; branchId?: unknown; kind?: unknown; from?: unknown; through?: unknown; customerId?: unknown } | null;
  const cafeId = salesId(input?.cafeId);
  const branchId = salesId(input?.branchId);
  const kind = input?.kind;
  if (kind !== "rfm" && kind !== "menu" && kind !== "rebuildMenuDay") throw new SalesRequestError("Choose an advanced analytics report.");
  const businessDate = nepalDateInput(new Date());
  if (kind === "rfm") {
    const id = input?.customerId == null ? null : salesId(input.customerId);
    return db.runTransaction(async (transaction) => {
      await authorizeAnalyticsRead(transaction, db, uid, cafeId, branchId, "customers", advancedAnalyticsFeatures.rfm);
      const report = await readRfm(transaction, db, cafeId, branchId, businessDate);
      return id ? { ...report, rows: report.rows.filter((row) => row.id === id) } : report;
    }, { readOnly: true });
  }

  const from = typeof input?.from === "string" ? input.from : "";
  const through = kind === "rebuildMenuDay" ? from : typeof input?.through === "string" ? input.through : "";
  return db.runTransaction(async (transaction) => {
    const plan = await authorizeAnalyticsRead(transaction, db, uid, cafeId, branchId, "products", advancedAnalyticsFeatures.menu);
    const invalid = validateAnalyticsRange({ from, through }, businessDate, historyStart(businessDate, plan.limits.analyticsHistoryMonths));
    if (invalid) throw new SalesRequestError(invalid);
    return kind === "menu" ? readMenu(transaction, db, cafeId, branchId, from, through)
      : rebuildMenuDay(transaction, db, cafeId, branchId, from);
  }, kind === "menu" ? { readOnly: true } : undefined);
}
