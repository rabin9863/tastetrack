import { orderBy, where } from "firebase/firestore";
import { EXPENSES_COLLECTION } from "@/constants/firestore";
import { createCoreRecord, getCoreRecord, listCoreRecords, updateCoreRecord, type CoreCursor } from "@/services/coreFirestore";
import { expenseCategories, type Expense, type ExpenseCategory } from "@/types/coreDomain";
import { boundedNumber, CoreValidationError, option, optionalText, requiredText } from "@/utils/coreValidation";
import { nepalStartOfDay } from "@/utils/nepalDate";

export type ExpenseInput = Pick<Expense,
  "branchId" | "category" | "description" | "amountNpr" | "paymentMethod" | "notes"
> & { date: string };

const expenseCategoryIds = Object.keys(expenseCategories) as ExpenseCategory[];

function validateExpense(input: ExpenseInput) {
  if (input.amountNpr <= 0) throw new CoreValidationError("Expense amount must be greater than zero.");
  return {
    branchId: optionalText(input.branchId, "a branch", 128),
    category: option(input.category, expenseCategoryIds, "expense category"),
    description: requiredText(input.description, "an expense description", 250),
    amountNpr: boundedNumber(input.amountNpr, "Expense amount"),
    expenseDate: nepalStartOfDay(input.date),
    paymentMethod: optionalText(input.paymentMethod, "a payment method", 60),
    notes: optionalText(input.notes, "notes", 1000),
  };
}

export function createExpense(cafeId: string, uid: string, input: ExpenseInput) {
  return createCoreRecord(EXPENSES_COLLECTION, cafeId, {
    ...validateExpense(input), createdByUserId: uid, updatedByUserId: uid,
  });
}

export function updateExpense(cafeId: string, id: string, uid: string, input: ExpenseInput) {
  return updateCoreRecord(EXPENSES_COLLECTION, cafeId, id, { ...validateExpense(input), updatedByUserId: uid });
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
