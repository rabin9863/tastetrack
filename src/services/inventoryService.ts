import { FirebaseError } from "firebase/app";
import {
  collection, doc, documentId, getDocFromServer, getDocsFromServer, limit, orderBy, query,
  runTransaction, serverTimestamp, where, writeBatch, type DocumentData, type DocumentReference,
} from "firebase/firestore";
import {
  BRANCH_INVENTORY_COLLECTION, BRANCH_STOCK_COLLECTION, CAFES_COLLECTION,
  INVENTORY_ITEMS_COLLECTION, INVENTORY_TRANSACTIONS_COLLECTION,
} from "@/constants/firestore";
import { db } from "@/lib/firebase/config";
import { coreRecord, coreTimestamps, getCoreRecord, listCoreRecords, updateCoreRecord, type CoreCursor } from "@/services/coreFirestore";
import {
  inventoryUnits, movementTypes, type BranchInventory, type InventoryItem, type InventoryTransaction, type MovementType, type RecordStatus,
} from "@/types/coreDomain";
import { boundedNumber, CoreValidationError, option, optionalText, quantityInThousandths, recordStatuses, requiredText } from "@/utils/coreValidation";

export type InventoryInput = Pick<InventoryItem, "name" | "sku" | "reorderLevel" | "estimatedUnitCostNpr" | "status">;

export interface MovementInput {
  type: MovementType;
  quantity: number;
  unitCostNpr?: number | null;
  reason?: string | null;
}

interface StockScope {
  cafeId: string;
  branchId: string;
  inventoryItemId: string;
}

const maxStockMilli = quantityInThousandths(1_000_000);
const stockConflictRetries = 2;

function stockCollection(cafeId: string, branchId: string) {
  return collection(db, CAFES_COLLECTION, cafeId, BRANCH_INVENTORY_COLLECTION, branchId, BRANCH_STOCK_COLLECTION);
}

function inventoryFields(input: InventoryInput) {
  return {
    name: requiredText(input.name, "an inventory item name", 100),
    sku: optionalText(input.sku, "a SKU", 60),
    reorderLevel: input.reorderLevel == null ? null : boundedNumber(input.reorderLevel, "Reorder level", 0, 1_000_000),
    estimatedUnitCostNpr: input.estimatedUnitCostNpr == null ? null : boundedNumber(input.estimatedUnitCostNpr, "Estimated unit cost"),
    status: option(input.status, recordStatuses, "status"),
  };
}

function validateMovement(input: MovementInput) {
  const type = option(input.type, movementTypes, "movement type");
  const quantityMilli = quantityInThousandths(input.quantity);
  if (type !== "adjustment" && quantityMilli === 0) {
    throw new CoreValidationError("Movement quantity must be greater than zero.");
  }
  return {
    type, quantityMilli,
    unitCostNpr: input.unitCostNpr == null ? null : boundedNumber(input.unitCostNpr, "Unit cost"),
    reason: type === "adjustment"
      ? requiredText(input.reason ?? "", "an adjustment reason", 500)
      : optionalText(input.reason, "a reason", 500),
  };
}

function writeMovement(
  writer: { set(ref: DocumentReference, fields: DocumentData): unknown }, scope: StockScope, uid: string,
  movement: ReturnType<typeof validateMovement>, previousMilli: number, transaction: DocumentReference,
) {
  const changed = movement.type === "usage" || movement.type === "waste" ? -movement.quantityMilli : movement.quantityMilli;
  const currentQuantityMilli = movement.type === "adjustment" ? movement.quantityMilli : previousMilli + changed;
  if (!Number.isSafeInteger(currentQuantityMilli) || currentQuantityMilli < 0) {
    throw new CoreValidationError("This movement exceeds the available stock.");
  }
  if (currentQuantityMilli > maxStockMilli) throw new CoreValidationError("The resulting balance exceeds the stock limit.");

  const stock = doc(stockCollection(scope.cafeId, scope.branchId), scope.inventoryItemId);
  writer.set(transaction, {
    ...scope, ...movement, createdByUserId: uid, occurredAt: serverTimestamp(), createdAt: serverTimestamp(),
  });
  writer.set(stock, { ...scope, currentQuantityMilli, lastTransactionId: transaction.id, updatedAt: serverTimestamp() });
}

export async function createInventoryItem(
  cafeId: string, input: InventoryInput & Pick<InventoryItem, "unit">,
  opening?: { branchId: string; quantity: number; uid: string },
) {
  const fields = inventoryFields(input);
  const unit = option(input.unit, inventoryUnits, "unit");
  const item = doc(collection(db, INVENTORY_ITEMS_COLLECTION));
  const batch = writeBatch(db);
  batch.set(item, { cafeId, ...fields, unit, ...coreTimestamps() });
  if (opening && opening.quantity !== 0) {
    if (fields.status !== "active") throw new CoreValidationError("Set the item to Active before adding opening stock.");
    writeMovement(batch, { cafeId, branchId: opening.branchId, inventoryItemId: item.id }, opening.uid,
      validateMovement({ type: "adjustment", quantity: opening.quantity, reason: "Opening balance" }),
      0, doc(collection(db, INVENTORY_TRANSACTIONS_COLLECTION)));
  }
  await batch.commit();
  return item.id;
}

export function updateInventoryItem(cafeId: string, id: string, input: InventoryInput) {
  return updateCoreRecord(INVENTORY_ITEMS_COLLECTION, cafeId, id, inventoryFields(input));
}

export function getInventoryItem(cafeId: string, id: string) {
  return getCoreRecord<InventoryItem>(INVENTORY_ITEMS_COLLECTION, cafeId, id);
}

export function listInventoryItems(cafeId: string, status?: RecordStatus, cursor: CoreCursor | null = null) {
  return listCoreRecords<InventoryItem>(INVENTORY_ITEMS_COLLECTION, cafeId, cursor, [
    ...(status ? [where("status", "==", status)] : []), orderBy("createdAt", "desc"),
  ]);
}

export async function readBranchStock(cafeId: string, branchId: string, ids: readonly string[]) {
  if (!ids.length) return [];
  const stock = await getDocsFromServer(query(
    stockCollection(cafeId, branchId), where(documentId(), "in", [...ids]), limit(ids.length),
  ));
  return stock.docs.map(coreRecord<BranchInventory>);
}

export function listInventoryTransactions(
  cafeId: string, branchId: string, itemId: string, cursor: CoreCursor | null = null,
) {
  return listCoreRecords<InventoryTransaction>(INVENTORY_TRANSACTIONS_COLLECTION, cafeId, cursor, [
    where("branchId", "==", branchId), where("inventoryItemId", "==", itemId), orderBy("occurredAt", "desc"),
  ]);
}

export async function recordInventoryTransaction(scope: StockScope, uid: string, input: MovementInput) {
  const movement = validateMovement(input);
  const item = doc(db, INVENTORY_ITEMS_COLLECTION, scope.inventoryItemId);
  const stock = doc(stockCollection(scope.cafeId, scope.branchId), scope.inventoryItemId);

  const movementRef = doc(collection(db, INVENTORY_TRANSACTIONS_COLLECTION));

  for (let attempt = 0; ; attempt += 1) {
    let observedMilli: number | undefined;
    try {
      await runTransaction(db, async (transaction) => {
        const [itemSnapshot, stockSnapshot] = await Promise.all([transaction.get(item), transaction.get(stock)]);
        const definition = itemSnapshot.data() as Pick<InventoryItem, "cafeId" | "status"> | undefined;
        if (definition?.cafeId !== scope.cafeId || definition.status !== "active") {
          throw new CoreValidationError("Select an active inventory item from this cafe.");
        }
        const balance = stockSnapshot.data() as BranchInventory | undefined;
        const currentMilli = balance?.currentQuantityMilli ?? 0;
        observedMilli = currentMilli;
        writeMovement(transaction, scope, uid, movement, currentMilli, movementRef);
      });
      return;
    } catch (error) {
      if (!(error instanceof FirebaseError) || error.code !== "permission-denied"
        || observedMilli === undefined || attempt >= stockConflictRetries) {
        throw error;
      }

      // Rules may evaluate the balance before a stale transaction precondition is reported.
      const latest = (await getDocFromServer(stock)).data() as BranchInventory | undefined;
      if (latest?.lastTransactionId === movementRef.id) return;
      if ((latest?.currentQuantityMilli ?? 0) === observedMilli) throw error;
    }
  }
}
