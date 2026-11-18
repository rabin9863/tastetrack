import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
import { BILLS_COLLECTION, ORDERS_COLLECTION } from "@/constants/firestore";
import { applyCheckoutAnalytics, prepareCheckoutAnalytics } from "@/services/server/analytics/checkout";
import { analyticsEvent } from "@/services/server/analytics/records";
import { authorizeSale, salesId, SalesRequestError } from "@/services/server/salesAccess";
import { commitStockChanges, prepareStockChanges, prepareStockRestorations, readRecipeDeductions } from "@/services/server/salesInventory";
import {
  dailySalesCounter, draftMatchesSaved, operationId, orderRevision, parseOrderDraft, readSaleItems, readSalesCustomer,
  readSaleStaff, salesRequestHash,
} from "@/services/server/salesRecords";
import { readOccupiedTable, releaseTable } from "@/services/server/tableService";
import { paymentMethods, type CheckoutInput, type CheckoutResult, type Order, type SaleDiscount } from "@/types/sales";
import { calculateSale, divideRounded, nprToPaisa } from "@/utils/saleMath";

function parseDiscount(discount: CheckoutInput["discount"]): SaleDiscount | null {
  if (discount === null) return null;
  if (!discount || !["fixed", "percentage"].includes(discount.type) || typeof discount.value !== "number"
    || !Number.isFinite(discount.value) || discount.value < 0) {
    throw new SalesRequestError("Enter a valid discount.");
  }
  if (discount.type === "percentage" && discount.value > 100) {
    throw new SalesRequestError("Percentage discount must be between 0 and 100.");
  }
  return { type: discount.type, value: nprToPaisa(discount.value) / 100 };
}

export function parseCheckout(body: unknown): CheckoutInput {
  const { cafeId, branchId, items, customerId, orderType, notes } = parseOrderDraft(body);
  const input = body as CheckoutInput;
  if (typeof input.paymentMethod !== "string" || !Object.hasOwn(paymentMethods, input.paymentMethod)) {
    throw new SalesRequestError("Choose a payment method.");
  }
  const openOrder = input.openOrder == null ? undefined : {
    id: operationId(input.openOrder.id), revision: orderRevision(input.openOrder.revision, 1),
  };
  return {
    cafeId, branchId, checkoutId: operationId(input.checkoutId), items, customerId, orderType,
    discount: parseDiscount(input.discount), paymentMethod: input.paymentMethod, notes,
    ...(openOrder ? { openOrder } : {}),
  };
}

export async function checkout(db: Firestore, uid: string, input: CheckoutInput): Promise<CheckoutResult> {
  const { cafeId, branchId, checkoutId, customerId, discount, orderType, paymentMethod, notes, openOrder } = input;
  const startedAt = new Date();
  const counter = dailySalesCounter(db, cafeId, branchId, startedAt);
  const orderRef = db.collection(ORDERS_COLLECTION).doc(openOrder?.id ?? checkoutId);
  const billRef = db.collection(BILLS_COLLECTION).doc(orderRef.id);
  const requestHash = salesRequestHash(input);
  const eventRef = analyticsEvent(db, cafeId, "checkout", checkoutId);

  return db.runTransaction(async (transaction) => {
    const { cafeName, branchName, userName } = await authorizeSale(transaction, db, uid, cafeId, branchId, "orders:create", startedAt);
    const recorded = (await transaction.get(orderRef)).data();
    if (recorded?.status === "completed") {
      if (recorded.cafeId !== cafeId || recorded.branchId !== branchId
        || (recorded.completedByUserId ?? recorded.createdByUserId) !== uid
        || (recorded.checkoutId ?? orderRef.id) !== checkoutId || recorded.checkoutHash !== requestHash) {
        throw new SalesRequestError("This checkout was already used. Open the order history for the receipt.", 409);
      }
      return { orderId: orderRef.id, billId: recorded.billId, billNumber: recorded.billNumber, totalNpr: recorded.totalNpr };
    }
    const active = recorded as Order | undefined;
    if (openOrder) {
      if (active?.cafeId !== cafeId || active.branchId !== branchId || active.status !== "open" || active.paymentStatus !== "unpaid") {
        throw new SalesRequestError("This order is no longer open in this branch.", 409);
      }
      if (active.revision !== openOrder.revision || !draftMatchesSaved(input, active)) {
        throw new SalesRequestError("Reload or save the latest order before checking out.", 409);
      }
    } else if (active || orderType === "dine_in") {
      throw new SalesRequestError("Open a table and save its dine-in order before checking out.", 409);
    }
    if ((await transaction.get(eventRef)).exists) {
      throw new SalesRequestError("This checkout was already used for another order.", 409);
    }
    const tableId = active?.tableId ?? null;
    if ((orderType === "dine_in") !== Boolean(tableId)) {
      throw new SalesRequestError("This order has an invalid table assignment.", 409);
    }
    const table = tableId ? await readOccupiedTable(transaction, db, input, tableId, orderRef.id) : null;
    const [orderedItems, customerRecord, counterRecord, issuer] = await Promise.all([
      readSaleItems(transaction, db, cafeId, input.items, active?.items),
      readSalesCustomer(transaction, db, input),
      transaction.get(counter.ref),
      readSaleStaff(transaction, db, cafeId, uid, userName),
    ]);
    const customer = customerRecord?.customer;
    const customerRef = customerRecord?.ref;
    const totals = calculateSale(orderedItems, discount);
    const items = orderedItems.map(({ item }) => item);
    const deductions = await readRecipeDeductions(transaction, db, cafeId, orderedItems);
    const stock = await prepareStockChanges(transaction, db, input, deductions);
    const current = counterRecord.data();
    const sequence = (current?.sequence ?? 0) + 1;
    const orderSequence = (current?.orderSequence ?? current?.sequence ?? 0) + (active ? 0 : 1);
    const orderNumber = active?.orderNumber ?? counter.number("ORD", orderSequence);
    const billNumber = counter.number("BILL", sequence);
    const timestamp = FieldValue.serverTimestamp();
    const shared = {
      cafeId, branchId, cafeName, branchName, orderNumber, orderType, customerId, customerName: customer?.name ?? null,
      tableId, tableName: table?.table.name ?? null, items,
      itemQuantity: items.reduce((quantity, item) => quantity + item.quantity, 0), ...totals, paymentStatus: "paid", paymentMethod,
    };
    const recordedAt = new Date();
    const paidAt = Timestamp.fromDate(recordedAt);
    const analytics = await prepareCheckoutAnalytics(transaction, db, {
      ...shared, ...issuer, issuedByUserId: uid, discountType: discount?.type ?? null, recordedAt,
    });
    const completed = {
      ...shared, checkoutId, checkoutHash: requestHash, completedByUserId: uid, billId: billRef.id, billNumber,
      status: "completed", discountType: discount?.type ?? null, discountValue: discount?.value ?? null,
      notes, confirmedAt: paidAt, completedAt: paidAt, cancelledAt: null, updatedAt: timestamp,
      stockDeductions: stock.map(({ inventoryItemId, quantityMilli }) => ({ inventoryItemId, quantityMilli })),
    };
    transaction.set(counter.ref, { sequence, orderSequence, updatedAt: timestamp }, { merge: true });
    if (active) transaction.update(orderRef, completed);
    else transaction.create(orderRef, { ...completed, ...issuer, createdByUserId: uid, createdAt: paidAt });
    transaction.create(billRef, {
      ...shared, ...issuer, orderId: orderRef.id, billNumber, issuedByUserId: uid, issuedAt: paidAt, createdAt: paidAt,
    });
    transaction.create(eventRef, { cafeId, branchId, kind: "checkout", sourceId: orderRef.id, eventId: checkoutId,
      occurredAt: paidAt, createdAt: timestamp });
    applyCheckoutAnalytics(transaction, db, analytics);
    releaseTable(transaction, table);
    if (customer && customerRef) {
      const totalOrders = (customer.totalOrders ?? 0) + 1;
      const totalVisits = (customer.totalVisits ?? 0) + 1;
      const spent = nprToPaisa(customer.totalSpentNpr ?? 0) + nprToPaisa(totals.totalNpr);
      if (!Number.isSafeInteger(spent * 2) || !Number.isSafeInteger(totalOrders) || totalOrders < 1
        || !Number.isSafeInteger(totalVisits) || totalVisits < 1) {
        throw new SalesRequestError("This customer’s order summary needs to be corrected first.", 409);
      }
      transaction.update(customerRef, {
        totalOrders, totalVisits, totalSpentNpr: spent / 100,
        averageOrderValueNpr: divideRounded(BigInt(spent), totalOrders) / 100,
        firstVisitAt: customer.firstVisitAt ?? timestamp, lastVisitAt: timestamp, updatedAt: timestamp,
      });
    }
    commitStockChanges(transaction, db, input, stock, { orderId: orderRef.id, orderNumber, uid, type: "usage", occurredAt: paidAt });
    return { orderId: orderRef.id, billId: billRef.id, billNumber, totalNpr: totals.totalNpr };
  });
}

export async function cancelOrder(db: Firestore, uid: string, body: unknown) {
  const input = body as Partial<Pick<Order, "cafeId" | "branchId"> & { orderId: string }> | null;
  const cafeId = salesId(input?.cafeId);
  const branchId = salesId(input?.branchId);
  const orderRef = db.collection(ORDERS_COLLECTION).doc(salesId(input?.orderId));
  return db.runTransaction(async (transaction) => {
    await authorizeSale(transaction, db, uid, cafeId, branchId, "orders:cancel", new Date());
    const order = (await transaction.get(orderRef)).data() as Order | undefined;
    if (order?.cafeId !== cafeId || order.branchId !== branchId) throw new SalesRequestError("Order not found.", 404);
    if (order.paymentStatus === "paid" || order.billId || (await transaction.get(db.collection(BILLS_COLLECTION).doc(orderRef.id))).exists) {
      throw new SalesRequestError("Refund workflow not implemented.", 409);
    }
    if (order.status === "cancelled") return { orderId: orderRef.id };
    if (!["open", "draft", "confirmed"].includes(order.status) || order.paymentStatus !== "unpaid") {
      throw new SalesRequestError("This order cannot be cancelled.", 409);
    }
    const table = order.tableId ? await readOccupiedTable(transaction, db, order, order.tableId, orderRef.id) : null;
    const stock = order.status === "open" ? [] : await prepareStockRestorations(transaction, db, order);
    const timestamp = FieldValue.serverTimestamp();
    transaction.update(orderRef, {
      status: "cancelled", paymentStatus: "cancelled", cancelledAt: timestamp, cancelledByUserId: uid, updatedAt: timestamp,
    });
    releaseTable(transaction, table);
    commitStockChanges(transaction, db, order, stock, { orderId: orderRef.id, orderNumber: order.orderNumber, uid, type: "purchase" });
    return { orderId: orderRef.id };
  });
}
