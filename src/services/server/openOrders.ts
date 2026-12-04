import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { ORDERS_COLLECTION } from "@/constants/firestore";
import { authorizeSale, salesId, SalesRequestError } from "@/services/server/salesAccess";
import { dailySalesCounter, operationId, orderRevision, parseOrderDraft, readSaleItems, readSalesCustomer, readSaleStaff, salesRequestHash } from "@/services/server/salesRecords";
import { runIdempotentTransaction } from "@/services/server/transactions";
import { readScopedTable } from "@/services/server/tableService";
import type { Order } from "@/types/sales";
import type { SaveOpenOrderInput } from "@/types/tableOperations";
import { calculateSale } from "@/utils/saleMath";

function parseOpenOrder(body: unknown): SaveOpenOrderInput {
  const draft = parseOrderDraft(body);
  const input = body as SaveOpenOrderInput;
  const tableId = input.tableId == null ? null : salesId(input.tableId);
  if ((draft.orderType === "dine_in") !== Boolean(tableId)) {
    throw new SalesRequestError("Select a table for a dine-in order or start a separate takeaway.");
  }
  return { ...draft, tableId, id: operationId(input.id), mutationId: operationId(input.mutationId), revision: orderRevision(input.revision, 0) };
}

export function saveOpenOrder(db: Firestore, uid: string, body: unknown) {
  const input = parseOpenOrder(body);
  const { id, cafeId, branchId, tableId, orderType, notes, mutationId } = input;
  const now = new Date();
  const counter = dailySalesCounter(db, cafeId, branchId, now);
  const ref = db.collection(ORDERS_COLLECTION).doc(id);
  const requestHash = salesRequestHash(input);

  return runIdempotentTransaction(db, async (transaction) => {
    const actor = await authorizeSale(transaction, db, uid, cafeId, branchId, "orders:create", now);
    const saved = (await transaction.get(ref)).data() as (Order & { lastSaveId?: string; lastSaveHash?: string; lastSavedByUserId?: string }) | undefined;
    if (saved && (saved.cafeId !== cafeId || saved.branchId !== branchId || saved.orderType !== orderType
      || (saved.tableId ?? null) !== tableId || saved.status !== "open" || saved.paymentStatus !== "unpaid")) {
      throw new SalesRequestError("This order is no longer open in this branch.", 409);
    }
    const tableRecord = tableId ? await readScopedTable(transaction, db, input, tableId) : null;
    if (tableRecord) {
      const { table } = tableRecord;
      if (!saved && table.activeOrderId) throw new SalesRequestError("This table already has an active order.", 409);
      if (saved ? table.status !== "occupied" || table.activeOrderId !== id : table.status !== "available") {
        throw new SalesRequestError("This table is unavailable. Reload the floor before continuing.", 409);
      }
    }
    if (saved?.lastSaveId === mutationId) {
      if (saved.lastSaveHash === requestHash && saved.lastSavedByUserId === uid) return { id, revision: saved.revision };
      throw new SalesRequestError("This save has already been used. Reload the order.", 409);
    }
    if (input.revision !== (saved?.revision ?? 0)) {
      throw new SalesRequestError("This order was updated by another device. Reload it before making changes.", 409);
    }

    const [lines, customer, staff, sequence] = await Promise.all([
      readSaleItems(transaction, db, cafeId, input.items, saved?.items, { addedAt: now.toISOString(), addedByUserId: uid }),
      readSalesCustomer(transaction, db, input),
      saved ? null : readSaleStaff(transaction, db, cafeId, uid, actor.userName),
      saved ? null : transaction.get(counter.ref),
    ]);
    const totals = calculateSale(lines, null);
    const timestamp = FieldValue.serverTimestamp();
    const revision = input.revision + 1;
    const itemQuantity = lines.reduce((total, line) => total + line.quantity, 0);
    const changes = {
      items: lines.map(({ item }) => item), itemQuantity, ...totals, customerId: customer?.ref.id ?? null,
      customerName: customer?.customer.name ?? null, customerPhone: customer?.customer.phoneNumber ?? null,
      notes, revision, lastSaveId: mutationId, lastSaveHash: requestHash, lastSavedByUserId: uid, updatedAt: timestamp,
    };
    if (saved) {
      transaction.update(ref, changes);
    } else {
      const current = sequence?.data();
      const orderSequence = (current?.orderSequence ?? current?.sequence ?? 0) + 1;
      transaction.set(counter.ref, { orderSequence, updatedAt: timestamp }, { merge: true });
      transaction.create(ref, {
        cafeId, branchId, cafeName: actor.cafeName, branchName: actor.branchName, orderType, tableId,
        tableName: tableRecord?.table.name ?? null, orderNumber: counter.number("ORD", orderSequence),
        ...staff, ...changes, createdByUserId: uid, createdAt: timestamp, status: "open", paymentStatus: "unpaid",
        paymentMethod: null, discountType: null, discountValue: null, confirmedAt: null, completedAt: null, cancelledAt: null,
      });
    }
    if (tableRecord) {
      transaction.update(tableRecord.ref, {
        status: "occupied", activeOrderId: id, updatedAt: timestamp,
        activeOrderSummary: {
          itemQuantity, totalNpr: totals.totalNpr, customerName: changes.customerName, openedAt: saved?.createdAt ?? timestamp,
        },
      });
    }
    return { id, revision };
  });
}
