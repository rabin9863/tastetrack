import { FieldValue, Timestamp, type Firestore, type Transaction } from "firebase-admin/firestore";
import {
  BILLS_COLLECTION, CUSTOMERS_COLLECTION, EXPENSES_COLLECTION, INVENTORY_ITEMS_COLLECTION, INVENTORY_TRANSACTIONS_COLLECTION,
  MENU_ITEMS_COLLECTION, ORDERS_COLLECTION, STAFF_PROFILES_COLLECTION,
} from "@/constants/firestore";
import { applyCheckoutAnalytics, prepareCheckoutAnalytics } from "@/services/server/analytics/checkout";
import { applyExpenseAnalytics } from "@/services/server/analytics/expenses";
import { applyInventoryAnalytics } from "@/services/server/analytics/movements";
import { aggregateDocument, analyticsEvent, eventTimeBounds } from "@/services/server/analytics/records";
import { duplicatePhoneMessage, initialCustomer, initializePhoneLookup, readPhoneIdentity, writePhoneIndex } from "@/services/server/customerIdentity";
import { customerSaleSummary } from "@/services/server/customerSaleSummary";
import { SalesRequestError } from "@/services/server/salesAccess";
import type { Customer } from "@/types/coreDomain";
import { historicalSaleTimeIssue } from "@/utils/historicalSaleDate";
import { digest } from "./csv";
import type { ImportRecord } from "./normalize";

const sourceDocumentId = (key: string) => `import-${key}`;
export function sourceMarkers(db: Firestore, cafeId: string, record: ImportRecord) {
  const keys = new Set([record.key]);
  if (record.kind === "sales" && record.externalBillNumber) {
    keys.add(digest(cafeId, record.kind, record.branchId, record.date, ["bill", record.externalBillNumber]));
  }
  return [...keys].map((key) => analyticsEvent(db, cafeId, "import", key));
}

export function sourceFingerprint(record: ImportRecord) {
  if (record.kind === "sales" && record.historicalAdjustmentNpr !== undefined) return record.key;
  const ignored = new Set(["row", "rowCount", "sourceRows", "key"]);
  if (record.kind === "sales") {
    for (const key of ["externalId", "externalOrderNumber", "externalBillNumber", "createCustomer"]) ignored.add(key);
  }
  return digest(Object.fromEntries(Object.entries(record).filter(([key]) => !ignored.has(key))));
}

export async function writeImportRecord(
  transaction: Transaction, db: Firestore, input: { jobId: string; cafeId: string; cafeName: string; branchName: string; uid: string },
  record: ImportRecord,
): Promise<"imported" | "skipped"> {
  const { cafeId, cafeName, branchName, uid, jobId } = input;
  const { branchId } = record;
  const markers = sourceMarkers(db, cafeId, record);
  const fingerprint = sourceFingerprint(record);
  const marked = (await transaction.getAll(...markers)).filter((doc) => doc.exists);
  if (marked.length) {
    if (marked.some((doc) => doc.get("fingerprint") !== fingerprint || doc.get("sourceId") !== marked[0].get("sourceId"))) {
      throw new SalesRequestError("An imported record already uses this source ID with different values.", 409);
    }
    for (const ref of markers.filter((marker) => !marked.some((doc) => doc.id === marker.id))) {
      transaction.create(ref, marked[0].data()!);
    }
    return "skipped";
  }

  if (record.kind === "sales") {
    const timeIssue = historicalSaleTimeIssue(record.occurred, new Date());
    if (timeIssue) throw new SalesRequestError(timeIssue, 409);
  }

  const timestamp = FieldValue.serverTimestamp();
  const scope = { cafeId, branchId };
  const audit = {
    source: "import", importJobId: jobId, sourceRowNumber: record.row, sourceExternalId: record.externalId,
    importedByUserId: uid, importedAt: timestamp,
  };
  const id = sourceDocumentId(record.key);
  let sourceId = id;
  let skipped = false;
  if (record.kind === "customers" || record.kind === "sales") {
    const { contact } = record;
    const identity = contact.phone ? await readPhoneIdentity(transaction, db, cafeId, contact.phone) : null;
    if (identity?.duplicate) throw new SalesRequestError(duplicatePhoneMessage, 409);
    const current = identity?.customer;
    const customer = current?.data() as Customer | undefined;
    if (!current && record.kind === "sales" && record.createCustomer && contact.phone && !contact.name) {
      throw new SalesRequestError("The reviewed customer is unavailable. Supply a customer name or review without customer creation.", 409);
    }
    const create = !current && (record.kind === "customers" || Boolean(record.createCustomer && contact.phone && contact.name));
    const customers = db.collection(CUSTOMERS_COLLECTION);
    const customerRef = current?.ref ?? (create ? contact.phone ? customers.doc() : customers.doc(sourceDocumentId(record.key)) : null);
    const initial = { ...initialCustomer(cafeId, { name: contact.name ?? "", phoneNumber: contact.phone, email: contact.email }), ...audit };
    const claimPhone = () => {
      initializePhoneLookup(transaction, identity?.ready ?? null);
      if (customerRef && contact.phone && identity && !identity.index.exists) {
        writePhoneIndex(transaction, identity.index, cafeId, contact.phone, customerRef.id);
      }
    };
    if (record.kind === "customers") {
      sourceId = customerRef!.id;
      skipped = !create;
      if (create) transaction.create(customerRef!, initial);
      claimPhone();
    } else {
      const { items, occurred, tableName, externalBillNumber, externalOrderNumber, originalPaymentMethod, orderType,
        staffName, staffProfileId, paymentMethod, subtotalNpr, discountNpr, totalNpr } = record;
      const itemRefs = [...new Set(items.map(({ menuItemId }) => menuItemId).filter((itemId) => !itemId.startsWith("historical-")))];
      const references = itemRefs.map((itemId) => db.collection(MENU_ITEMS_COLLECTION).doc(itemId));
      if (staffProfileId) references.push(db.collection(STAFF_PROFILES_COLLECTION).doc(staffProfileId));
      if (references.length) {
        const snapshots = await transaction.getAll(...references);
        const staff = staffProfileId ? snapshots.at(-1) : undefined;
        const staffBranches = staff?.get("branchIds") as string[] | undefined;
        if (snapshots.some((snapshot) => snapshot.get("cafeId") !== cafeId)
          || (staffBranches?.length && !staffBranches.includes(record.branchId))) {
          throw new SalesRequestError("A reviewed product or staff reference is no longer available for this branch.", 409);
        }
      }
      const recordedAt = new Date(occurred);
      const paidAt = Timestamp.fromDate(recordedAt);
      const discountType = discountNpr ? "fixed" : null;
      const orderNumber = externalOrderNumber ?? `IMP-ORD-${record.key.slice(0, 16).toUpperCase()}`;
      const billNumber = externalBillNumber ?? `IMP-BILL-${record.key.slice(0, 16).toUpperCase()}`;
      const shared = {
        ...audit, ...scope, branchId: record.branchId, cafeName, branchName, customerId: customerRef?.id ?? null,
        customerName: contact.name || customer?.name || null, staffProfileId, staffName, staffNameSnapshot: staffName || null,
        tableId: null, tableName, externalOrderNumber, externalBillNumber, orderType, orderNumber, paymentMethod, sourceRows: record.sourceRows,
        originalPaymentMethod, items, itemQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
        subtotalNpr, discountNpr, totalNpr, paymentStatus: "paid", createdAt: paidAt,
        ...(record.historicalAdjustmentNpr === undefined ? {} : { historicalAdjustmentNpr: record.historicalAdjustmentNpr }),
      };
      const analytics = await prepareCheckoutAnalytics(transaction, db, { ...shared, issuedByUserId: uid, discountType, recordedAt });
      claimPhone();
      if (customerRef) {
        const summary = customerSaleSummary(customer ?? {}, totalNpr, paidAt);
        if (create) transaction.create(customerRef, { ...initial, ...summary });
        else transaction.update(customerRef, summary);
      }
      transaction.create(db.collection(ORDERS_COLLECTION).doc(id), {
        ...shared, customerPhone: contact.phone, billId: id, billNumber, status: "completed", notes: null,
        createdByUserId: uid, completedByUserId: uid, discountType, discountValue: discountNpr || null, stockDeductions: [],
        confirmedAt: paidAt, completedAt: paidAt, cancelledAt: null, updatedAt: timestamp,
      });
      transaction.create(db.collection(BILLS_COLLECTION).doc(id), {
        ...shared, billNumber, orderId: id, issuedByUserId: uid, issuedAt: paidAt,
      });
      applyCheckoutAnalytics(transaction, db, analytics);
    }
  } else if (record.kind === "expenses") {
    const { description, category, amountNpr, paymentMethod, originalPaymentMethod, occurred } = record;
    const expenseDate = new Date(occurred);
    applyExpenseAnalytics(transaction, db, null, { ...scope, category, amountNpr, expenseDate });
    transaction.create(db.collection(EXPENSES_COLLECTION).doc(id), {
      ...audit, ...scope, description, category, amountNpr, paymentMethod, originalPaymentMethod, expenseDate: Timestamp.fromDate(expenseDate),
      notes: null, analyticsApplied: true, createdByUserId: uid, updatedByUserId: uid, createdAt: timestamp, updatedAt: timestamp,
    });
  } else {
    const { inventoryItemId, type, unit, quantityMilli, quantityDeltaMilli, unitCostNpr, reason, occurred } = record;
    const [item, aggregate] = await transaction.getAll(db.collection(INVENTORY_ITEMS_COLLECTION).doc(inventoryItemId),
      aggregateDocument(db, "inventory", scope, inventoryItemId));
    if (item.get("cafeId") !== cafeId || item.get("unit") !== unit) throw new SalesRequestError("The inventory item or its unit changed after review.", 409);
    const occurredAt = Timestamp.fromDate(new Date(occurred));
    const prior = aggregate.get("lastMovementAt");
    const movement = { ...scope, branchId: record.branchId, inventoryItemId, type, quantityMilli, quantityDeltaMilli, unitCostNpr };
    transaction.create(db.collection(INVENTORY_TRANSACTIONS_COLLECTION).doc(id), {
      ...audit, ...movement, unit, reason, analyticsOnly: true, occurredAt, createdByUserId: uid, createdAt: timestamp,
    });
    applyInventoryAnalytics(transaction, db, movement, eventTimeBounds(occurredAt, null, prior).last);
  }
  for (const marker of markers) {
    transaction.create(marker, { ...scope, sourceId, fingerprint, importJobId: jobId, kind: "import", importType: record.kind, createdAt: timestamp });
  }
  return skipped ? "skipped" : "imported";
}
