import { FieldValue, type Timestamp, type Firestore, type Transaction } from "firebase-admin/firestore";
import {
  BRANCH_INVENTORY_COLLECTION, BRANCH_STOCK_COLLECTION, CAFES_COLLECTION, INVENTORY_ITEMS_COLLECTION,
  INVENTORY_TRANSACTIONS_COLLECTION, MENU_ITEM_INGREDIENTS_COLLECTION,
} from "@/constants/firestore";
import { applyInventoryAnalytics } from "@/services/server/analytics/movements";
import type { BranchInventory, InventoryItem, MenuItem, MenuItemIngredient } from "@/types/coreDomain";
import type { Order, StockDeduction } from "@/types/sales";
import { quantityInThousandths } from "@/utils/coreValidation";
import { salesId, SalesRequestError } from "@/services/server/salesAccess";

type SaleScope = Pick<Order, "cafeId" | "branchId">;
type OrderedMenuItem = { menu: MenuItem; quantity: number };
type RecipeLine = Pick<MenuItemIngredient, "inventoryItemId" | "quantityRequired" | "unit">;

export async function readRecipeDeductions(
  transaction: Transaction, db: Firestore, cafeId: string, items: OrderedMenuItem[],
) {
  const tracked = items.filter(({ menu }) => menu.trackInventory);
  const deductions = new Map<string, StockDeduction & { unit: RecipeLine["unit"]; usedBy: string[] }>();
  if (!tracked.length) return deductions;

  const recipes = await transaction.getAll(...tracked.map(({ menu }) => db.collection(MENU_ITEM_INGREDIENTS_COLLECTION).doc(menu.id)));
  for (const [index, recipe] of recipes.entries()) {
    if (!recipe.exists) continue;
    const { menu, quantity } = tracked[index];
    const data = recipe.data();
    if (data?.cafeId !== cafeId || data.menuItemId !== menu.id || !Array.isArray(data.ingredients) || data.ingredients.length > 30) {
      throw new SalesRequestError(`Check the recipe configuration for ${menu.name}.`, 409);
    }
    for (const line of data.ingredients as RecipeLine[]) {
      if (!line || typeof line.quantityRequired !== "number" || !(line.quantityRequired > 0)) {
        throw new SalesRequestError(`Check the ingredient quantity for ${menu.name}.`, 409);
      }
      const id = salesId(line.inventoryItemId);
      const perItem = quantityInThousandths(line.quantityRequired);
      const accumulated = deductions.get(id);
      if (accumulated && accumulated.unit !== line.unit) {
        throw new SalesRequestError(`Check the ingredient units for ${menu.name}.`, 409);
      }
      const usedBy = `${quantity} × ${menu.name}`;
      if (accumulated) {
        accumulated.quantityMilli += quantity * perItem;
        if (!accumulated.usedBy.includes(usedBy)) accumulated.usedBy.push(usedBy);
      } else {
        deductions.set(id, { inventoryItemId: id, unit: line.unit, quantityMilli: quantity * perItem, usedBy: [usedBy] });
      }
      if (deductions.size > 200) throw new SalesRequestError("This order uses too many distinct ingredients. Split it into smaller orders.", 409);
    }
  }
  return deductions;
}

function stockDocument(db: Firestore, { cafeId, branchId }: SaleScope, inventoryItemId: string) {
  return db.collection(CAFES_COLLECTION).doc(cafeId).collection(BRANCH_INVENTORY_COLLECTION).doc(branchId)
    .collection(BRANCH_STOCK_COLLECTION).doc(inventoryItemId);
}

export async function prepareStockChanges(
  transaction: Transaction, db: Firestore, scope: SaleScope,
  deductions: Awaited<ReturnType<typeof readRecipeDeductions>>,
) {
  const entries = [...deductions.values()];
  if (!entries.length) return [];
  const refs = entries.map(({ inventoryItemId }) => stockDocument(db, scope, inventoryItemId));
  const [definitions, balances] = await Promise.all([
    transaction.getAll(...entries.map(({ inventoryItemId }) => db.collection(INVENTORY_ITEMS_COLLECTION).doc(inventoryItemId))),
    transaction.getAll(...refs),
  ]);
  return entries.map(({ inventoryItemId, quantityMilli, unit, usedBy }, index) => {
    const item = definitions[index].data() as InventoryItem | undefined;
    const balance = balances[index].data() as BranchInventory | undefined;
    if (item?.cafeId !== scope.cafeId || item.status !== "active" || unit !== item.unit) {
      throw new SalesRequestError(`Check the inventory setup and units for ${usedBy.join(", ")}.`, 409);
    }
    if (balance && (balance.cafeId !== scope.cafeId || balance.branchId !== scope.branchId
      || balance.inventoryItemId !== inventoryItemId || !Number.isSafeInteger(balance.currentQuantityMilli))) {
      throw new SalesRequestError(`Check the branch stock record for ${item.name}.`, 409);
    }
    const current = (balance?.currentQuantityMilli ?? 0) - quantityMilli;
    if (!Number.isSafeInteger(current) || current < 0) {
      throw new SalesRequestError(`Not enough ${item.name} for ${usedBy.join(", ")}.`, 409);
    }
    return { inventoryItemId, quantityMilli, current, unitCostNpr: item.estimatedUnitCostNpr ?? null };
  });
}

export async function prepareStockRestorations(transaction: Transaction, db: Firestore, order: Order) {
  const deductions = order.stockDeductions ?? [];
  if (!deductions.length) return [];
  if (deductions.length > 200 || new Set(deductions.map(({ inventoryItemId }) => inventoryItemId)).size !== deductions.length) {
    throw new SalesRequestError("Reconcile this order’s stock deductions before cancelling it.", 409);
  }
  const balances = await transaction.getAll(...deductions.map(
    ({ inventoryItemId }) => stockDocument(db, order, inventoryItemId),
  ));
  return deductions.map((deduction, index) => {
    const balance = balances[index].data() as BranchInventory | undefined;
    const current = (balance?.currentQuantityMilli ?? -1) + deduction.quantityMilli;
    if (balance?.cafeId !== order.cafeId || balance.branchId !== order.branchId
      || balance.inventoryItemId !== deduction.inventoryItemId
      || !Number.isSafeInteger(balance.currentQuantityMilli) || balance.currentQuantityMilli < 0
      || !Number.isSafeInteger(deduction.quantityMilli) || deduction.quantityMilli <= 0
      || !Number.isSafeInteger(current) || current > 1_000_000_000) {
      throw new SalesRequestError("Stock must be reconciled before this order can be cancelled.", 409);
    }
    return { ...deduction, current, unitCostNpr: null };
  });
}

export function commitStockChanges(
  transaction: Transaction, db: Firestore, scope: SaleScope, changes: Awaited<ReturnType<typeof prepareStockChanges>>,
  sale: { orderId: string; orderNumber: string; uid: string; type: "usage" | "purchase"; occurredAt?: Timestamp },
) {
  const timestamp = FieldValue.serverTimestamp();
  for (const { inventoryItemId, quantityMilli, current, unitCostNpr } of changes) {
    const attributes = { cafeId: scope.cafeId, branchId: scope.branchId, inventoryItemId };
    const movement = db.collection(INVENTORY_TRANSACTIONS_COLLECTION).doc();
    const recorded = {
      ...attributes, orderId: sale.orderId, type: sale.type, quantityMilli, unitCostNpr,
      quantityDeltaMilli: sale.type === "usage" ? -quantityMilli : quantityMilli,
      movementOrigin: sale.type === "usage" ? "checkout" as const : "cancellation" as const,
    };
    transaction.create(movement, {
      ...recorded,
      reason: sale.type === "usage" ? `Sale ${sale.orderNumber}` : `Stock restored for cancelled order ${sale.orderNumber}`,
      createdByUserId: sale.uid, occurredAt: sale.occurredAt ?? timestamp, createdAt: timestamp,
    });
    applyInventoryAnalytics(transaction, db, recorded);
    transaction.set(stockDocument(db, scope, inventoryItemId), {
      ...attributes, currentQuantityMilli: current, lastTransactionId: movement.id, updatedAt: timestamp,
    });
  }
}
