import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
import { EXPENSES_COLLECTION } from "@/constants/firestore";
import { applyExpenseAnalytics } from "@/services/server/analytics/expenses";
import { analyticsEvent } from "@/services/server/analytics/records";
import { authorizeCoreMutation, requireAssignedBranch, requireCoreBranch, salesId, SalesRequestError } from "@/services/server/salesAccess";
import { operationId, salesRequestHash } from "@/services/server/salesRecords";
import { expenseCategories, type ExpenseCategory, type ExpenseInput } from "@/types/coreDomain";
import { boundedNumber, option, optionalText, requiredText } from "@/utils/coreValidation";
import { nepalStartOfDay } from "@/utils/nepalDate";
import { nprToPaisa } from "@/utils/saleMath";

const categories = Object.keys(expenseCategories) as ExpenseCategory[];

function parseExpense(value: unknown) {
  const input = value as Partial<ExpenseInput> | null;
  if (!input || typeof input.amountNpr !== "number" || typeof input.date !== "string" || typeof input.description !== "string"
    || typeof input.category !== "string" || (input.branchId != null && typeof input.branchId !== "string")
    || (input.notes != null && typeof input.notes !== "string") || (input.paymentMethod != null && typeof input.paymentMethod !== "string")) {
    throw new SalesRequestError("Enter a valid expense.");
  }
  const amountPaisa = nprToPaisa(boundedNumber(input.amountNpr, "Expense amount"));
  if (amountPaisa < 1) throw new SalesRequestError("Expense amount must be at least NPR 0.01.");
  return {
    branchId: input.branchId?.trim() ? salesId(input.branchId.trim()) : null,
    category: option(input.category, categories, "expense category"),
    description: requiredText(input.description, "an expense description", 250),
    amountNpr: amountPaisa / 100,
    expenseDate: nepalStartOfDay(input.date),
    paymentMethod: optionalText(input.paymentMethod, "a payment method", 60),
    notes: optionalText(input.notes, "notes", 1000),
  };
}

export async function writeExpense(db: Firestore, uid: string, body: unknown) {
  const request = body as { cafeId?: unknown; id?: unknown; mutationId?: unknown; action?: unknown; input?: unknown } | null;
  const cafeId = salesId(request?.cafeId);
  const id = salesId(request?.id);
  const mutationId = operationId(request?.mutationId);
  const action = request?.action;
  if (action !== "create" && action !== "update" && action !== "delete") throw new SalesRequestError("Choose a valid expense action.");
  const next = action === "delete" ? null : parseExpense(request?.input);
  const requestHash = salesRequestHash({ id, action, next });
  const ref = db.collection(EXPENSES_COLLECTION).doc(id);
  const eventRef = analyticsEvent(db, cafeId, "expense", mutationId);

  return db.runTransaction(async (transaction) => {
    const actor = await authorizeCoreMutation(transaction, db, uid, cafeId, "expenses:view", "expenses");
    const [record, marker] = await transaction.getAll(ref, eventRef);
    if (marker.exists) {
      if (marker.get("actorId") === uid && marker.get("requestHash") === requestHash) return { id };
      throw new SalesRequestError("This expense action was already used. Reload the expense.", 409);
    }
    const current = record.data();
    if (action === "create" ? current : current?.cafeId !== cafeId) {
      throw new SalesRequestError(action === "create" ? "This expense identifier is already in use." : "Expense not found.", action === "create" ? 409 : 404);
    }
    if (current) requireAssignedBranch(actor, current.branchId ?? null);
    if (next) requireAssignedBranch(actor, next.branchId);
    if (next?.branchId) await requireCoreBranch(transaction, db, cafeId, next.branchId);
    const previous = current?.analyticsApplied === true ? {
      cafeId, branchId: current.branchId ?? null, category: current.category as ExpenseCategory,
      amountNpr: current.amountNpr as number, expenseDate: (current.expenseDate as Timestamp).toDate(),
    } : null;
    const timestamp = FieldValue.serverTimestamp();
    applyExpenseAnalytics(transaction, db, previous, next && { ...next, cafeId });
    if (next) {
      const changes = { ...next, updatedByUserId: uid, updatedAt: timestamp, analyticsApplied: true };
      if (action === "create") transaction.create(ref, { ...changes, cafeId, createdByUserId: uid, createdAt: timestamp });
      else transaction.update(ref, changes);
    } else transaction.delete(ref);
    transaction.create(eventRef, {
      cafeId, branchId: next ? next.branchId : current?.branchId ?? null, kind: "expense",
      sourceId: id, eventId: mutationId, action, actorId: uid, requestHash, occurredAt: timestamp, createdAt: timestamp,
    });
    return { id };
  });
}
