import { createHash } from "node:crypto";
import type { Firestore, Transaction } from "firebase-admin/firestore";
import {
  MENU_ITEM_INGREDIENTS_COLLECTION, MENU_ITEMS_COLLECTION, SALES_COUNTERS_COLLECTION, STAFF_PROFILES_COLLECTION,
} from "@/constants/firestore";
import { readRecipeInventory, recipeLines } from "@/services/server/menuRecipes";
import { salesId, SalesRequestError } from "@/services/server/salesAccess";
import { customerPhone, duplicatePhoneMessage, readPhoneIdentity, resolveCustomer } from "@/services/server/customerIdentity";
import type { MenuItem, StaffProfile } from "@/types/coreDomain";
import { orderTypes, type CartEntry, type OrderDraft, type OrderItemSnapshot } from "@/types/sales";
import { optionalText } from "@/utils/coreValidation";
import { estimateMenuCost } from "@/utils/menuCost";
import { nepalDateInput } from "@/utils/nepalDate";
import { calculateLineTotal, MAX_CART_LINES, MAX_LINE_QUANTITY, nprToPaisa } from "@/utils/saleMath";

export function operationId(value: unknown) {
  const id = salesId(value);
  if (!/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/.test(id)) {
    throw new SalesRequestError("Start a new order or checkout and try again.");
  }
  return id;
}

export function orderRevision(value: unknown, minimum: number) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum || value >= Number.MAX_SAFE_INTEGER) {
    throw new SalesRequestError("Reload the order and try again.");
  }
  return value;
}

export function parseOrderDraft(body: unknown): OrderDraft {
  const input = body as OrderDraft | null;
  if (!Array.isArray(input?.items) || input.items.length < 1 || input.items.length > MAX_CART_LINES) {
    throw new SalesRequestError(`Add between 1 and ${MAX_CART_LINES} different menu items.`);
  }
  if (typeof input.orderType !== "string" || !Object.hasOwn(orderTypes, input.orderType)) {
    throw new SalesRequestError("Choose a valid order type.");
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
    cafeId: salesId(input.cafeId), branchId: salesId(input.branchId), items,
    customerId: input.customerId === null ? null : salesId(input.customerId), orderType: input.orderType,
    notes: optionalText(input.notes, "order notes", 500),
  };
}

export function salesRequestHash(value: object) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function dailySalesCounter(db: Firestore, cafeId: string, branchId: string, date: Date) {
  const day = nepalDateInput(date).replaceAll("-", "");
  const ref = db.collection(SALES_COUNTERS_COLLECTION).doc(cafeId).collection("branches").doc(branchId).collection("days").doc(day);
  return { ref, number: (prefix: "ORD" | "BILL", sequence: number) => {
    if (!Number.isSafeInteger(sequence) || sequence < 1) throw new Error("Invalid daily sales counter.");
    return `${prefix}-${day}-${String(sequence).padStart(4, "0")}`;
  } };
}

export async function readSalesCustomer(transaction: Transaction, db: Firestore, draft: OrderDraft) {
  if (!draft.customerId) return null;
  const selected = await resolveCustomer(transaction, db, draft.cafeId, draft.customerId);
  if (!selected || selected.customer.status !== "active") {
    throw new SalesRequestError("The selected customer is unavailable. Select another customer or use Walk-in.", 409);
  }
  const phone = customerPhone(selected.customer);
  if (phone) {
    const identity = await readPhoneIdentity(transaction, db, draft.cafeId, phone);
    if (identity.duplicate || (identity.customer && identity.customer.id !== selected.ref.id)) {
      throw new SalesRequestError(duplicatePhoneMessage, 409);
    }
  }
  return selected;
}

export async function readSaleStaff(transaction: Transaction, db: Firestore, cafeId: string, uid: string, userName: string) {
  const record = await transaction.get(db.collection(STAFF_PROFILES_COLLECTION)
    .where("cafeId", "==", cafeId).where("userId", "==", uid).where("employmentStatus", "==", "active").limit(1));
  const staff = record.docs[0];
  const profile = staff?.data() as StaffProfile | undefined;
  return { staffProfileId: staff?.id ?? null, staffName: profile?.displayName ?? userName };
}

export async function readSaleItems(
  transaction: Transaction, db: Firestore, cafeId: string, cart: CartEntry[],
  existing: OrderItemSnapshot[] = [], addition?: { addedByUserId: string; addedAt: string },
) {
  const saved = new Map(existing.map((line) => [line.menuItemId, line]));
  const [records, recipes] = await Promise.all([
    transaction.getAll(...cart.map(({ menuItemId }) => db.collection(MENU_ITEMS_COLLECTION).doc(menuItemId))),
    transaction.getAll(...cart.map(({ menuItemId }) => db.collection(MENU_ITEM_INGREDIENTS_COLLECTION).doc(menuItemId))),
  ]);
  const lines = recipes.map((recipe, index) => recipeLines(recipe, cafeId, cart[index].menuItemId));
  const inventory = await readRecipeInventory(transaction, db, lines.flatMap((recipe, index) => saved.has(cart[index].menuItemId) ? [] : recipe));
  return records.map((record, index) => {
    const menu = record.data() as MenuItem | undefined;
    const { quantity, unitPriceNpr } = cart[index];
    const prior = saved.get(record.id);
    if (menu?.cafeId !== cafeId || (menu.status !== "active" && (!prior || quantity > prior.quantity))) {
      const name = menu?.cafeId === cafeId ? menu.name : "A menu item";
      throw new SalesRequestError(`${name} is no longer available. Refresh the menu and review your cart.`, 409);
    }
    const price = nprToPaisa(prior?.unitPriceNpr ?? menu.sellingPriceNpr);
    if (price !== nprToPaisa(unitPriceNpr)) {
      throw new SalesRequestError(`The price of ${menu.name} changed. Refresh the menu and review your cart.`, 409);
    }
    const amount = calculateLineTotal(price / 100, quantity) / 100;
    const snapshot = prior ?? {
      menuItemId: record.id, name: menu.name, categoryId: menu.categoryId ?? null, unitPriceNpr: price / 100,
      estimatedUnitCostNpr: estimateMenuCost(cafeId, menu.estimatedCostNpr, lines[index], inventory).estimatedUnitCostNpr, ...addition,
    };
    const item = { ...snapshot, quantity, lineSubtotalNpr: amount, lineTotalNpr: amount };
    return { menu: { ...menu, id: record.id, name: item.name }, quantity, unitPriceNpr: item.unitPriceNpr, item, recipe: recipes[index] };
  });
}

export function draftMatchesSaved(draft: OrderDraft, saved: { orderType: string; customerId: string | null; notes: string | null; items: OrderItemSnapshot[] }) {
  return draft.orderType === saved.orderType && draft.customerId === saved.customerId && draft.notes === saved.notes
    && draft.items.length === saved.items.length && draft.items.every((item, index) => {
      const previous = saved.items[index];
      return item.menuItemId === previous.menuItemId && item.quantity === previous.quantity && item.unitPriceNpr === previous.unitPriceNpr;
    });
}
