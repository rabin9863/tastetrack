import { FieldValue, Timestamp, type Firestore, type Transaction } from "firebase-admin/firestore";
import type { AnalyticsScope } from "@/types/analytics";
import type { Bill, OrderItemSnapshot, SaleDiscount } from "@/types/sales";
import { nepalBusinessPeriod } from "@/utils/nepalDate";
import { allocateDiscount, nprToPaisa } from "@/utils/saleMath";
import { aggregateDocument, eventTimeBounds, increments, productDayDocument, profitPeriods, zeroProfitMetrics } from "./records";

type CheckoutEvent = AnalyticsScope & Pick<Bill, "customerId" | "staffProfileId" | "items" | "itemQuantity"
  | "orderType" | "paymentMethod" | "subtotalNpr" | "discountNpr" | "historicalAdjustmentNpr" | "totalNpr" | "issuedByUserId"> & {
  discountType: SaleDiscount["type"] | null;
  recordedAt: Date;
};

export function productDeltas(items: OrderItemSnapshot[], subtotalPaisa: number, discountPaisa: number) {
  const grosses = items.map((item) => nprToPaisa(item.lineSubtotalNpr));
  const discounts = allocateDiscount(grosses, subtotalPaisa, discountPaisa);
  return items.map((item, index) => {
    const gross = grosses[index];
    const discount = item.discountAllocatedNpr == null ? discounts[index] : nprToPaisa(item.discountAllocatedNpr);
    const cost = item.estimatedUnitCostNpr == null ? 0 : nprToPaisa(item.estimatedUnitCostNpr) * item.quantity;
    const historicalIncrease = nprToPaisa(item.historicalIncreaseAllocatedNpr ?? 0);
    return { item, discount, revenue: gross - discount + historicalIncrease, cost, unknownCost: item.estimatedUnitCostNpr == null ? item.quantity : 0 };
  });
}

export async function prepareCheckoutAnalytics(transaction: Transaction, db: Firestore, event: CheckoutEvent) {
  const { cafeId, branchId, recordedAt, customerId, staffProfileId } = event;
  const scope = { cafeId, branchId };
  const period = nepalBusinessPeriod(recordedAt);
  const daily = aggregateDocument(db, "daily", scope, period.businessDate);
  const monthly = aggregateDocument(db, "monthly", scope, period.businessMonth);
  const customer = customerId ? aggregateDocument(db, "customers", scope, customerId) : null;
  const staff = staffProfileId ? aggregateDocument(db, "staff", scope, staffProfileId) : null;
  const productRefs = event.items.map(({ menuItemId }) => aggregateDocument(db, "products", scope, menuItemId));
  const uniqueProducts = [...new Map(productRefs.map((ref) => [ref.id, ref])).values()];
  const snapshots = await transaction.getAll(daily, monthly, ...uniqueProducts, ...(customer ? [customer] : []), ...(staff ? [staff] : []));
  const previous = new Map(snapshots.map((snapshot) => [snapshot.ref.path, snapshot.data()]));
  return { event, scope, period, daily, monthly, customer, staff, productRefs, previous };
}

export function applyCheckoutAnalytics(
  transaction: Transaction, db: Firestore, prepared: Awaited<ReturnType<typeof prepareCheckoutAnalytics>>,
) {
  const { event, scope, period, daily, monthly, customer, staff, productRefs, previous } = prepared;
  const { customerId, staffProfileId, recordedAt, itemQuantity } = event;
  const timestamp = Timestamp.fromDate(recordedAt);
  const updatedAt = FieldValue.serverTimestamp();
  const gross = nprToPaisa(event.subtotalNpr);
  const net = nprToPaisa(event.totalNpr);
  const discount = nprToPaisa(event.discountNpr);
  const increase = nprToPaisa(Math.max(0, -(event.historicalAdjustmentNpr ?? 0)));
  const dineIn = event.orderType === "dine_in";
  const takeaway = event.orderType === "takeaway";
  const unknownOrderType = event.orderType === "unknown";
  const productSales = productDeltas(event.items, gross, discount);
  const totals = {
    ...increments({
      grossSalesPaisa: gross, netSalesPaisa: net, discountPaisa: discount, orderCount: 1, billCount: 1, itemQuantity,
      discountedOrderCount: discount > 0 ? 1 : 0,
      fixedDiscountOrderCount: discount > 0 && event.discountType === "fixed" ? 1 : 0,
      percentageDiscountOrderCount: discount > 0 && event.discountType === "percentage" ? 1 : 0,
      dineInOrderCount: dineIn ? 1 : 0, takeawayOrderCount: takeaway ? 1 : 0,
      dineInSalesPaisa: dineIn ? net : 0, takeawaySalesPaisa: takeaway ? net : 0,
      customerLinkedOrderCount: customerId ? 1 : 0, walkInOrderCount: customerId ? 0 : 1,
    }),
    payments: { [event.paymentMethod]: increments({ salesPaisa: net, orderCount: 1 }) },
    ...(unknownOrderType ? increments({ unknownOrderTypeCount: 1, unknownOrderTypeSalesPaisa: net }) : {}),
    ...(increase ? increments({ historicalIncreasePaisa: increase }) : {}),
  };
  const days = { businessDate: period.businessDate, dayOfWeek: period.dayOfWeek, dayOfWeekNumber: period.dayOfWeekNumber };
  transaction.set(daily, { ...scope, ...days, ...totals, createdAt: previous.get(daily.path)?.createdAt ?? timestamp, updatedAt }, { merge: true });
  transaction.set(monthly, { ...scope, businessMonth: period.businessMonth, ...totals,
    createdAt: previous.get(monthly.path)?.createdAt ?? timestamp, updatedAt }, { merge: true });
  transaction.set(aggregateDocument(db, "hourly", scope, period.hourKey), {
    ...scope, businessDate: period.businessDate, hour: period.hour, hourKey: period.hourKey,
    ...increments({ orderCount: 1, netSalesPaisa: net, itemQuantity }), updatedAt,
  }, { merge: true });
  const foodCost = productSales.reduce((total, line) => total + line.cost, 0);
  const unknownCostUnits = productSales.reduce((total, line) => total + line.unknownCost, 0);
  for (const profit of profitPeriods(recordedAt)) {
    transaction.set(aggregateDocument(db, "profit", scope, profit.periodType, profit.periodKey), {
      ...scope, ...profit, updatedAt, ...increments({
        ...zeroProfitMetrics, revenuePaisa: net, estimatedFoodCostPaisa: foodCost,
        estimatedGrossProfitPaisa: net - foodCost, unknownCostUnits, estimatedOperatingResultPaisa: net,
      }),
    }, { merge: true });
  }
  const countedProducts = new Set<string>();
  for (const [index, line] of productSales.entries()) {
    const ref = productRefs[index];
    const prior = previous.get(ref.path);
    const time = eventTimeBounds(timestamp, prior?.firstSoldAt, prior?.lastSoldAt);
    const latest = time.last === timestamp;
    const deltas = {
      units: line.item.quantity, revenuePaisa: line.revenue, costPaisa: line.cost, unknownCostUnits: line.unknownCost,
    };
    transaction.set(productDayDocument(db, scope, period.businessDate, line.item.menuItemId), {
      ...scope, businessDate: period.businessDate, menuItemId: line.item.menuItemId, name: line.item.name,
      ...increments(deltas), updatedAt,
    }, { merge: true });
    transaction.set(ref, {
      ...scope, menuItemId: line.item.menuItemId,
      categoryId: latest ? line.item.categoryId : prior?.categoryId ?? null,
      nameSnapshot: latest ? line.item.name : prior?.nameSnapshot ?? line.item.name,
      ...increments({
        unitsSold: line.item.quantity, orderCount: countedProducts.has(ref.id) ? 0 : 1, revenuePaisa: line.revenue, discountAllocatedPaisa: line.discount,
        estimatedCostPaisa: line.cost, estimatedProfitPaisa: line.revenue - line.cost, unknownCostUnits: line.unknownCost,
      }),
      firstSoldAt: time.first, lastSoldAt: time.last, createdAt: prior?.createdAt ?? timestamp, updatedAt,
    }, { merge: true });
    countedProducts.add(ref.id);
  }
  if (customer) {
    const prior = previous.get(customer.path);
    const time = eventTimeBounds(timestamp, prior?.firstVisitAt, prior?.lastVisitAt);
    transaction.set(customer, {
      ...scope, customerId, updatedAt, firstVisitAt: time.first, lastVisitAt: time.last,
      ...increments({
        totalOrders: 1, totalVisits: 1, totalSpentPaisa: net, totalDiscountReceivedPaisa: discount,
        dineInOrders: dineIn ? 1 : 0, takeawayOrders: takeaway ? 1 : 0,
        ...(unknownOrderType ? { unknownOrderTypeOrders: 1 } : {}),
      }),
    }, { merge: true });
  }
  if (staff) {
    const prior = previous.get(staff.path);
    const time = eventTimeBounds(timestamp, prior?.firstSaleAt, prior?.lastSaleAt);
    transaction.set(staff, {
      ...scope, staffProfileId, updatedAt, firstSaleAt: time.first, lastSaleAt: time.last,
      lastSaleByUserId: time.last === timestamp ? event.issuedByUserId : prior?.lastSaleByUserId ?? event.issuedByUserId,
      ...increments({
        orderCount: 1, netSalesPaisa: net, itemQuantity, discountPaisa: discount,
        dineInOrders: dineIn ? 1 : 0, takeawayOrders: takeaway ? 1 : 0,
        ...(unknownOrderType ? { unknownOrderTypeOrders: 1 } : {}),
      }),
    }, { merge: true });
  }
}
