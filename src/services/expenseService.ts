import { orderBy, where } from "firebase/firestore";
import { EXPENSES_COLLECTION } from "@/constants/firestore";
import { getCoreRecord, listCoreRecords, type CoreCursor } from "@/services/coreFirestore";
import { submitCoreMutation } from "@/services/coreMutations";
import type { Expense, ExpenseCategory, ExpenseInput } from "@/types/coreDomain";
import { CoreValidationError } from "@/utils/coreValidation";
import { nepalStartOfDay } from "@/utils/nepalDate";

export function createExpense(cafeId: string, uid: string, input: ExpenseInput, mutationId = crypto.randomUUID()) {
  return submitCoreMutation<{ id: string }>(uid, "/api/expenses", { cafeId, id: mutationId, mutationId, action: "create", input });
}

export function updateExpense(cafeId: string, id: string, uid: string, input: ExpenseInput, mutationId = crypto.randomUUID()) {
  return submitCoreMutation<{ id: string }>(uid, "/api/expenses", { cafeId, id, mutationId, action: "update", input });
}

export function deleteExpense(cafeId: string, id: string, uid: string, mutationId = crypto.randomUUID()) {
  return submitCoreMutation<{ id: string }>(uid, "/api/expenses", { cafeId, id, mutationId, action: "delete" });
}

export function getExpense(cafeId: string, id: string) {
  return getCoreRecord<Expense>(EXPENSES_COLLECTION, cafeId, id);
}

export interface ExpenseFilters {
  branchId?: string;
  category?: ExpenseCategory;
  from?: string;
  through?: string;
}

export function listExpenses(cafeId: string, filters: ExpenseFilters = {}, cursor: CoreCursor | null = null) {
  const from = filters.from ? nepalStartOfDay(filters.from) : null;
  const until = filters.through ? new Date(nepalStartOfDay(filters.through).getTime() + 86_400_000) : null;
  if (from && until && from >= until) throw new CoreValidationError("Choose an end date on or after the start date.");
  return listCoreRecords<Expense>(EXPENSES_COLLECTION, cafeId, cursor, [
    ...(filters.branchId ? [where("branchId", "==", filters.branchId)] : []),
    ...(filters.category ? [where("category", "==", filters.category)] : []),
    ...(from ? [where("expenseDate", ">=", from)] : []),
    ...(until ? [where("expenseDate", "<", until)] : []),
    orderBy("expenseDate", "desc"),
  ]);
}
