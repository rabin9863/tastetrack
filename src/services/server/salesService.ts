import { createHash } from "node:crypto";
import { FieldValue, type Firestore } from "firebase-admin/firestore";
import {
  BILLS_COLLECTION, CUSTOMERS_COLLECTION, MENU_ITEMS_COLLECTION, ORDERS_COLLECTION,
  SALES_COUNTERS_COLLECTION, STAFF_PROFILES_COLLECTION,
} from "@/constants/firestore";
import { authorizeSale, salesId, SalesRequestError } from "@/services/server/salesAccess";
import { commitStockChanges, prepareStockChanges, prepareStockRestorations, readRecipeDeductions } from "@/services/server/salesInventory";
import type { Customer, MenuItem, StaffProfile } from "@/types/coreDomain";
import { orderTypes, paymentMethods, type CheckoutInput, type CheckoutResult, type Order, type SaleDiscount } from "@/types/sales";
import { optionalText } from "@/utils/coreValidation";
import { nepalDateInput } from "@/utils/nepalDate";
import { calculateLineTotal, calculateSale, divideRounded, MAX_CART_LINES, MAX_LINE_QUANTITY, nprToPaisa } from "@/utils/saleMath";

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
  const input = body as CheckoutInput;
  if (!input || !Array.isArray(input.items) || input.items.length < 1 || input.items.length > MAX_CART_LINES) {
    throw new SalesRequestError(`Add between 1 and ${MAX_CART_LINES} different menu items.`);
  }
  const checkoutId = salesId(input.checkoutId);
  if (!/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/.test(checkoutId)) {
    throw new SalesRequestError("Start a new checkout and try again.");
  }
  if (typeof input.orderType !== "string" || !Object.hasOwn(orderTypes, input.orderType)
    || typeof input.paymentMethod !== "string" || !Object.hasOwn(paymentMethods, input.paymentMethod)) {
    throw new SalesRequestError("Choose an order type and payment method.");
  }
  if (input.notes != null && typeof input.notes !== "string") throw new SalesRequestError("Enter valid order notes.");
  const items = input.items.map((entry) => {
    if (!entry || !Number.isInteger(entry.quantity) || entry.quantity < 1 || entry.quantity > MAX_LINE_QUANTITY
      || typeof entry.unitPriceNpr !== "number") {
      throw new SalesRequestError("Check the prices and quantities in your cart.");
    }
    return { menuItemId: salesId(entry.menuItemId), quantity: entry.quantity, unitPriceNpr: nprToPaisa(entry.unitPriceNpr) / 100 };
  });
  if (new Set(items.map(({ menuItemId }) => menuItemId)).size !== items.length) {
    throw new SalesRequestError("Combine duplicate menu items in the cart.");
  }
  items.sort((left, right) => left.menuItemId < right.menuItemId ? -1 : 1);
  return {
    cafeId: salesId(input.cafeId), branchId: salesId(input.branchId), checkoutId, items,
    customerId: input.customerId === null ? null : salesId(input.customerId), orderType: input.orderType,
    discount: parseDiscount(input.discount), paymentMethod: input.paymentMethod, notes: optionalText(input.notes, "order notes", 500),
  };
}

export async function checkout(db: Firestore, uid: string, input: CheckoutInput): Promise<CheckoutResult> {
  const { cafeId, branchId, checkoutId, customerId, discount, orderType, paymentMethod, notes } = input;
  const startedAt = new Date();
  const day = nepalDateInput(startedAt).replaceAll("-", "");
  const counter = db.collection(SALES_COUNTERS_COLLECTION).doc(cafeId).collection("branches").doc(branchId).collection("days").doc(day);
  const orderRef = db.collection(ORDERS_COLLECTION).doc(checkoutId);
  const billRef = db.collection(BILLS_COLLECTION).doc(checkoutId);
  const customerRef = customerId ? db.collection(CUSTOMERS_COLLECTION).doc(customerId) : null;
  const requestHash = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  const menuRefs = input.items.map(({ menuItemId }) => db.collection(MENU_ITEMS_COLLECTION).doc(menuItemId));
  const staffQuery = db.collection(STAFF_PROFILES_COLLECTION)
    .where("cafeId", "==", cafeId).where("userId", "==", uid).where("employmentStatus", "==", "active").limit(1);

  return db.runTransaction(async (transaction) => {
    const { cafeName, branchName, userName } = await authorizeSale(transaction, db, uid, cafeId, branchId, "orders:create", startedAt);
    const recorded = (await transaction.get(orderRef)).data();
    if (recorded) {
      if (recorded.cafeId !== cafeId || recorded.branchId !== branchId || recorded.createdByUserId !== uid
        || recorded.checkoutHash !== requestHash) {
        throw new SalesRequestError("This checkout was already used. Start a new order.", 409);
      }
      return { orderId: orderRef.id, billId: recorded.billId, billNumber: recorded.billNumber, totalNpr: recorded.totalNpr };
    }

    const [menuRecords, customerRecord, counterRecord, staffRecord] = await Promise.all([
      transaction.getAll(...menuRefs),
      customerRef ? transaction.get(customerRef) : null,
      transaction.get(counter),
      transaction.get(staffQuery),
    ]);
    const customer = customerRecord?.data() as Customer | undefined;
    if (customerId && (customer?.cafeId !== cafeId || customer.status !== "active")) {
      throw new SalesRequestError("The selected customer is unavailable. Select another customer or use Walk-in.", 409);
    }
    const staff = staffRecord.docs[0];
    const staffProfile = staff?.data() as StaffProfile | undefined;
    const orderedItems = menuRecords.map((record, index) => {
      const menu = record.data() as MenuItem | undefined;
      const { quantity, unitPriceNpr } = input.items[index];
      if (menu?.cafeId !== cafeId || menu.status !== "active") {
        const name = menu?.cafeId === cafeId ? menu.name : "A menu item";
        throw new SalesRequestError(`${name} is no longer available. Refresh the menu and review your cart.`, 409);
      }
      const currentPrice = nprToPaisa(menu.sellingPriceNpr);
      if (currentPrice !== nprToPaisa(unitPriceNpr)) {
        throw new SalesRequestError(`The price of ${menu.name} changed. Refresh the menu and review your cart.`, 409);
      }
      return { menu: { ...menu, id: record.id }, quantity, unitPriceNpr: currentPrice / 100 };
    });
    const totals = calculateSale(orderedItems, discount);
    const items = orderedItems.map(({ menu, quantity, unitPriceNpr }) => {
      const amount = calculateLineTotal(unitPriceNpr, quantity) / 100;
      return {
        menuItemId: menu.id, name: menu.name, categoryId: menu.categoryId ?? null, unitPriceNpr, quantity,
        estimatedUnitCostNpr: menu.estimatedCostNpr ?? null, lineSubtotalNpr: amount, lineTotalNpr: amount,
      };
    });
    const deductions = await readRecipeDeductions(transaction, db, cafeId, orderedItems);
    const stock = await prepareStockChanges(transaction, db, input, deductions);
    const sequence = (counterRecord.data()?.sequence ?? 0) + 1;
    if (!Number.isSafeInteger(sequence) || sequence < 1) throw new Error("Invalid daily sales counter.");
    const suffix = `${day}-${String(sequence).padStart(4, "0")}`;
    const orderNumber = `ORD-${suffix}`;
    const billNumber = `BILL-${suffix}`;
    const timestamp = FieldValue.serverTimestamp();
    const shared = {
      cafeId, branchId, cafeName, branchName, orderNumber, orderType, customerId, customerName: customer?.name ?? null,
      staffProfileId: staff?.id ?? null, staffName: staffProfile?.displayName ?? userName, items,
      itemQuantity: items.reduce((quantity, item) => quantity + item.quantity, 0), ...totals,
      paymentStatus: "paid", paymentMethod, createdAt: timestamp,
    };
    transaction.set(counter, { sequence, updatedAt: timestamp });
    transaction.create(orderRef, {
      ...shared, createdByUserId: uid, checkoutHash: requestHash, billId: billRef.id, billNumber,
      status: "completed", discountType: discount?.type ?? null, discountValue: discount?.value ?? null,
      notes, confirmedAt: timestamp, completedAt: timestamp, cancelledAt: null, updatedAt: timestamp,
      stockDeductions: stock.map(({ inventoryItemId, quantityMilli }) => ({ inventoryItemId, quantityMilli })),
    });
    transaction.create(billRef, { ...shared, orderId: orderRef.id, billNumber, issuedByUserId: uid, issuedAt: timestamp });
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
    commitStockChanges(transaction, db, input, stock, { orderId: orderRef.id, orderNumber, uid, type: "usage" });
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
    if (!["draft", "confirmed"].includes(order.status) || order.paymentStatus !== "unpaid") {
      throw new SalesRequestError("This order cannot be cancelled.", 409);
    }
    const stock = await prepareStockRestorations(transaction, db, order);
    const timestamp = FieldValue.serverTimestamp();
    transaction.update(orderRef, {
      status: "cancelled", paymentStatus: "cancelled", cancelledAt: timestamp, cancelledByUserId: uid, updatedAt: timestamp,
    });
    commitStockChanges(transaction, db, order, stock, { orderId: orderRef.id, orderNumber: order.orderNumber, uid, type: "purchase" });
    return { orderId: orderRef.id };
  });
}
