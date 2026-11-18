import { collection, documentId, getDocsFromServer, limit, orderBy, query, where } from "firebase/firestore";
import {
  BRANCH_INVENTORY_COLLECTION, BRANCH_STOCK_COLLECTION, CAFES_COLLECTION, INVENTORY_ITEMS_COLLECTION, INVENTORY_TRANSACTIONS_COLLECTION,
} from "@/constants/firestore";
import { db } from "@/lib/firebase/config";
import { coreRecord, createCoreRecord, getCoreRecord, listCoreRecords, updateCoreRecord, type CoreCursor } from "@/services/coreFirestore";
import { submitCoreMutation } from "@/services/coreMutations";
import { inventoryUnits, type BranchInventory, type InventoryItem, type InventoryTransaction, type RecordStatus } from "@/types/coreDomain";
import { option } from "@/utils/coreValidation";
import { inventoryFields, type InventoryInput, type MovementInput } from "@/utils/inventoryFields";

interface StockScope {
  cafeId: string;
  branchId: string;
  inventoryItemId: string;
}

function stockCollection(cafeId: string, branchId: string) {
  return collection(db, CAFES_COLLECTION, cafeId, BRANCH_INVENTORY_COLLECTION, branchId, BRANCH_STOCK_COLLECTION);
}

export async function createInventoryItem(
  cafeId: string, input: InventoryInput & Pick<InventoryItem, "unit">,
  opening?: { branchId: string; quantity: number; uid: string; mutationId?: string },
) {
  const definition = { ...inventoryFields(input), unit: option(input.unit, inventoryUnits, "unit") };
  if (opening && opening.quantity !== 0) {
    const mutationId = opening.mutationId ?? crypto.randomUUID();
    const result = await submitCoreMutation<{ id: string }>(opening.uid, "/api/inventory", {
      action: "opening", cafeId, branchId: opening.branchId, inventoryItemId: mutationId, mutationId, definition,
      movement: { quantity: opening.quantity },
    });
    return result.id;
  }
  const result = await createCoreRecord(INVENTORY_ITEMS_COLLECTION, cafeId, definition);
  return result.id;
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

export function recordInventoryTransaction(scope: StockScope, uid: string, movement: MovementInput, mutationId = crypto.randomUUID()) {
  return submitCoreMutation<{ id: string }>(uid, "/api/inventory", { ...scope, mutationId, action: "record", movement });
}
