import { FieldValue, type Firestore, type Transaction } from "firebase-admin/firestore";
import { TABLES_COLLECTION } from "@/constants/firestore";
import { authorizeSale, salesId, SalesRequestError } from "@/services/server/salesAccess";
import type { CafeTable, TableFields } from "@/types/tableOperations";
import { optionalText, requiredText } from "@/utils/coreValidation";

type TableScope = Pick<CafeTable, "cafeId" | "branchId">;

export async function readScopedTable(transaction: Transaction, db: Firestore, scope: TableScope, tableId: string) {
  const ref = db.collection(TABLES_COLLECTION).doc(tableId);
  const table = (await transaction.get(ref)).data() as CafeTable | undefined;
  if (table?.cafeId !== scope.cafeId || table.branchId !== scope.branchId) {
    throw new SalesRequestError("Table not found in this branch.", 404);
  }
  return { ref, table };
}

export async function readOccupiedTable(
  transaction: Transaction, db: Firestore, scope: TableScope, tableId: string, orderId: string,
) {
  const current = await readScopedTable(transaction, db, scope, tableId);
  if (current.table.status !== "occupied" || current.table.activeOrderId !== orderId) {
    throw new SalesRequestError("This table’s active order changed. Reload the table before continuing.", 409);
  }
  return current;
}

export function releaseTable(transaction: Transaction, table: Awaited<ReturnType<typeof readOccupiedTable>> | null) {
  if (table) transaction.update(table.ref, {
    status: "available", activeOrderId: null, activeOrderSummary: null, updatedAt: FieldValue.serverTimestamp(),
  });
}

function tableFields(input: Partial<TableFields> | null | undefined): TableFields {
  if (typeof input?.name !== "string" || (input.code != null && typeof input.code !== "string")) {
    throw new SalesRequestError("Enter a valid table name and code.");
  }
  const sortOrder = input.sortOrder ?? 0;
  const capacity = input.capacity ?? null;
  if (!Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 999999) {
    throw new SalesRequestError("Enter a sort order between 0 and 999,999.");
  }
  if (capacity !== null && (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 9999)) {
    throw new SalesRequestError("Enter a capacity between 1 and 9,999.");
  }
  return { name: requiredText(input.name, "a table name", 80), code: optionalText(input.code, "a table code", 24), capacity, sortOrder };
}

async function requireUniqueTable(
  transaction: Transaction, db: Firestore, scope: TableScope, id: string, fields: TableFields, existing?: CafeTable,
) {
  const tables = db.collection(TABLES_COLLECTION).where("cafeId", "==", scope.cafeId).where("branchId", "==", scope.branchId);
  if (fields.name !== existing?.name) {
    const matches = await transaction.get(tables.where("name", "==", fields.name).limit(2));
    if (matches.docs.some((record) => record.id !== id)) {
      throw new SalesRequestError("This branch already has a table with that name.", 409);
    }
  }
  if (fields.code && fields.code !== existing?.code) {
    const matches = await transaction.get(tables.where("code", "==", fields.code).limit(2));
    if (matches.docs.some((record) => record.id !== id)) {
      throw new SalesRequestError("This branch already has a table with that code.", 409);
    }
  }
}

export async function manageTable(db: Firestore, uid: string, body: unknown) {
  const input = body as Partial<TableScope & { action: string; id: string; fields: TableFields }> | null;
  const scope = { cafeId: salesId(input?.cafeId), branchId: salesId(input?.branchId) };
  const action = input?.action;
  if (action !== "create" && action !== "edit" && action !== "disable" && action !== "enable") {
    throw new SalesRequestError("Choose a valid table action.");
  }
  const id = salesId(input?.id);
  const fields = action === "create" || action === "edit" ? tableFields(input?.fields) : null;
  return db.runTransaction(async (transaction) => {
    await authorizeSale(transaction, db, uid, scope.cafeId, scope.branchId, "tables:manage", new Date());
    const timestamp = FieldValue.serverTimestamp();
    if (action === "create" && fields) {
      const ref = db.collection(TABLES_COLLECTION).doc(id);
      const existing = (await transaction.get(ref)).data();
      if (existing) {
        if (existing.cafeId === scope.cafeId && existing.branchId === scope.branchId && existing.createdByUserId === uid
          && Object.entries(fields).every(([key, value]) => existing[key] === value)) return { id };
        throw new SalesRequestError("This table identifier is already in use.", 409);
      }
      await requireUniqueTable(transaction, db, scope, id, fields);
      transaction.create(ref, {
        ...scope, ...fields, status: "available", activeOrderId: null, activeOrderSummary: null,
        createdByUserId: uid, createdAt: timestamp, updatedAt: timestamp,
      });
      return { id };
    }
    const { ref, table } = await readScopedTable(transaction, db, scope, id);
    if (action === "edit" && fields) {
      await requireUniqueTable(transaction, db, scope, id, fields, table);
      transaction.update(ref, { ...fields, updatedAt: timestamp });
    } else {
      if (table.status === "occupied" || table.activeOrderId) {
        throw new SalesRequestError("Finish or cancel the active order before changing this table’s availability.", 409);
      }
      if (action === "enable" && table.status !== "disabled") {
        throw new SalesRequestError("Only disabled tables can be enabled.", 409);
      }
      transaction.update(ref, { status: action === "disable" ? "disabled" : "available", updatedAt: timestamp });
    }
    return { id };
  });
}
