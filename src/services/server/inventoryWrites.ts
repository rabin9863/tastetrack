import { FieldValue, type Firestore } from "firebase-admin/firestore";
import {
  BRANCH_INVENTORY_COLLECTION, BRANCH_STOCK_COLLECTION, CAFES_COLLECTION, INVENTORY_ITEMS_COLLECTION, INVENTORY_TRANSACTIONS_COLLECTION,
} from "@/constants/firestore";
import { applyInventoryAnalytics } from "@/services/server/analytics/movements";
import { authorizeCoreMutation, requireAssignedBranch, requireCoreBranch, salesId, SalesRequestError } from "@/services/server/salesAccess";
import { operationId, salesRequestHash } from "@/services/server/salesRecords";
import { inventoryUnits, type InventoryItem } from "@/types/coreDomain";
import { option, quantityInThousandths } from "@/utils/coreValidation";
import { inventoryFields, movementFields, type InventoryInput, type MovementInput } from "@/utils/inventoryFields";

function openingItem(value: unknown) {
  const input = value as (InventoryInput & Pick<InventoryItem, "unit">) | null;
  if (!input || typeof input.name !== "string" || (input.sku != null && typeof input.sku !== "string")) {
    throw new SalesRequestError("Enter a valid inventory item.");
  }
  const fields = inventoryFields(input);
  if (fields.status !== "active") throw new SalesRequestError("Set the item to Active before adding opening stock.");
  return { ...fields, unit: option(input.unit, inventoryUnits, "unit") };
}

const maxStockMilli = quantityInThousandths(1_000_000);

export async function writeInventory(db: Firestore, uid: string, body: unknown) {
  const request = body as {
    cafeId?: unknown; branchId?: unknown; inventoryItemId?: unknown; mutationId?: unknown;
    action?: unknown; movement?: MovementInput; definition?: unknown;
  } | null;
  const cafeId = salesId(request?.cafeId);
  const branchId = salesId(request?.branchId);
  const inventoryItemId = salesId(request?.inventoryItemId);
  const mutationId = operationId(request?.mutationId);
  const action = request?.action;
  if (action !== "opening" && action !== "record") throw new SalesRequestError("Choose a valid inventory action.");
  const input = request?.movement;
  if (!input || typeof input.quantity !== "number" || (input.reason != null && typeof input.reason !== "string")) {
    throw new SalesRequestError("Enter a valid stock movement.");
  }
  const definition = action === "opening" ? openingItem(request?.definition) : null;
  const movement = movementFields(definition ? { type: "adjustment", quantity: input.quantity, reason: "Opening balance" } : input);
  if (definition && !movement.quantityMilli) throw new SalesRequestError("Enter a positive opening balance.");
  const scope = { cafeId, branchId, inventoryItemId };
  const hash = salesRequestHash({ ...scope, action, movement, definition });
  const ref = db.collection(INVENTORY_TRANSACTIONS_COLLECTION).doc(mutationId);
  const itemRef = db.collection(INVENTORY_ITEMS_COLLECTION).doc(inventoryItemId);
  const stockRef = db.collection(CAFES_COLLECTION).doc(cafeId).collection(BRANCH_INVENTORY_COLLECTION)
    .doc(branchId).collection(BRANCH_STOCK_COLLECTION).doc(inventoryItemId);

  return db.runTransaction(async (transaction) => {
    const actor = await authorizeCoreMutation(transaction, db, uid, cafeId, "inventory:view", "inventoryAnalytics");
    requireAssignedBranch(actor, branchId);
    await requireCoreBranch(transaction, db, cafeId, branchId, true);
    const [previousMovement, item, stock] = await transaction.getAll(ref, itemRef, stockRef);
    if (previousMovement.exists) {
      if (previousMovement.get("operationHash") === hash && previousMovement.get("createdByUserId") === uid) return { id: inventoryItemId };
      throw new SalesRequestError("This stock movement was already used. Reload the inventory.", 409);
    }
    if (definition ? item.exists || stock.exists : item.get("cafeId") !== cafeId || item.get("status") !== "active") {
      throw new SalesRequestError(definition ? "This item identifier is already in use." : "Select an active inventory item from this cafe.", 409);
    }
    const previous = stock.get("currentQuantityMilli") ?? 0;
    if (!Number.isSafeInteger(previous) || previous < 0
      || (stock.exists && (stock.get("cafeId") !== cafeId || stock.get("branchId") !== branchId || stock.get("inventoryItemId") !== inventoryItemId))) {
      throw new SalesRequestError("Check the branch stock record before recording a movement.", 409);
    }
    const { type, quantityMilli } = movement;
    const currentQuantityMilli = type === "adjustment" ? quantityMilli
      : previous + (type === "purchase" ? quantityMilli : -quantityMilli);
    if (currentQuantityMilli < 0) throw new SalesRequestError("This movement exceeds the available stock.", 409);
    if (currentQuantityMilli > maxStockMilli) throw new SalesRequestError("The resulting balance exceeds the stock limit.", 409);

    const timestamp = FieldValue.serverTimestamp();
    const recorded = { ...scope, ...movement, quantityDeltaMilli: currentQuantityMilli - previous };
    if (definition) transaction.create(itemRef, { cafeId, ...definition, createdAt: timestamp, updatedAt: timestamp });
    transaction.create(ref, { ...recorded, operationHash: hash, createdByUserId: uid, occurredAt: timestamp, createdAt: timestamp });
    transaction.set(stockRef, { ...scope, currentQuantityMilli, lastTransactionId: ref.id, updatedAt: timestamp });
    applyInventoryAnalytics(transaction, db, recorded);
    return { id: inventoryItemId };
  });
}
