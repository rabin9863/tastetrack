import type { User } from "firebase/auth";
import { doc, getDocFromServer, orderBy, where } from "firebase/firestore";
import { ORDERS_COLLECTION, TABLES_COLLECTION } from "@/constants/firestore";
import { db } from "@/lib/firebase/config";
import { listCoreRecords, type CoreCursor } from "@/services/coreFirestore";
import { postSale } from "@/services/sales";
import type { Order, OrderType } from "@/types/sales";
import type { CafeTable, SaveOpenOrderInput, SaveOpenOrderResult, TableFields } from "@/types/tableOperations";

export function listTables(cafeId: string, branchId: string, cursor: CoreCursor | null) {
  return listCoreRecords<CafeTable>(TABLES_COLLECTION, cafeId, cursor, [
    where("branchId", "==", branchId), orderBy("sortOrder"),
  ]);
}

export function listOpenOrders(cafeId: string, branchId: string, type: OrderType, cursor: CoreCursor | null) {
  return listCoreRecords<Order>(ORDERS_COLLECTION, cafeId, cursor, [
    where("branchId", "==", branchId), where("status", "==", "open"), where("orderType", "==", type), orderBy("createdAt", "desc"),
  ]);
}

export async function readTable(cafeId: string, branchId: string, id: string) {
  const snapshot = await getDocFromServer(doc(db, TABLES_COLLECTION, id));
  const value = snapshot.data();
  return value?.cafeId === cafeId && value.branchId === branchId ? { ...value, id: snapshot.id } as CafeTable : null;
}

type TableMutation = Pick<CafeTable, "cafeId" | "branchId" | "id">
  & ({ action: "create" | "edit"; fields: TableFields } | { action: "enable" | "disable" });

export function submitTableMutation(user: User, input: TableMutation) {
  return postSale<{ id: string }>(user, "/api/tables", input);
}

export function submitOpenOrder(user: User, input: SaveOpenOrderInput) {
  return postSale<SaveOpenOrderResult>(user, "/api/sales/open", input);
}
