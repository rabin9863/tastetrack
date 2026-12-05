import { AggregateField, type Firestore, type Transaction } from "firebase-admin/firestore";
import { hasPlanFeature } from "@/config/plans";
import { hasPermission } from "@/config/roles";
import { EXPENSES_COLLECTION } from "@/constants/firestore";
import { authorizePerformanceRead, salesId, SalesRequestError } from "@/services/server/salesAccess";
import { expenseCategories, type ExpenseCategory } from "@/types/coreDomain";
import { historyStart, shiftAnalyticsDay, validateAnalyticsRange, type AnalyticsRange } from "@/utils/analyticsView";
import { nepalDateInput, nepalStartOfDay } from "@/utils/nepalDate";
import { nprToPaisa } from "@/utils/saleMath";

export function expenseLedger(db: Firestore, cafeId: string, branchId: string | null, range: AnalyticsRange) {
  let query = db.collection(EXPENSES_COLLECTION).where("cafeId", "==", cafeId);
  if (branchId) query = query.where("branchId", "==", branchId);
  return query.where("expenseDate", ">=", nepalStartOfDay(range.from))
    .where("expenseDate", "<", nepalStartOfDay(shiftAnalyticsDay(range.through, 1))).orderBy("expenseDate", "desc");
}

export async function expenseLedgerTotal(transaction: Transaction, query: FirebaseFirestore.Query) {
  const previous = await transaction.get(query.aggregate({ amount: AggregateField.sum("amountNpr") }));
  return nprToPaisa(previous.data().amount ?? 0);
}

function rangeValue(value: unknown) {
  const range = value as Partial<AnalyticsRange> | null;
  if (typeof range?.from !== "string" || typeof range.through !== "string") throw new SalesRequestError("Choose a valid expense period.");
  return { from: range.from, through: range.through };
}

export async function readExpenseLedgerSummary(db: Firestore, uid: string, body: unknown) {
  const input = body as { cafeId?: unknown; branchId?: unknown; range?: unknown; previous?: unknown; categories?: unknown } | null;
  const cafeId = salesId(input?.cafeId);
  const branchId = input?.branchId == null ? null : salesId(input.branchId);
  const range = rangeValue(input?.range);
  const previous = input?.previous == null ? null : rangeValue(input.previous);
  const today = nepalDateInput(new Date());
  return db.runTransaction(async (transaction) => {
    const { role, plan } = await authorizePerformanceRead(transaction, db, uid, cafeId, branchId);
    if (!hasPlanFeature(plan, "profitAnalytics") || !hasPermission(role, "analytics:profit:view")) {
      throw new SalesRequestError("Profit analytics is unavailable for this subscription.", 403);
    }
    const earliest = historyStart(today, plan.limits.analyticsHistoryMonths);
    const issue = validateAnalyticsRange(range, today, earliest) || (previous && validateAnalyticsRange(previous, today, earliest));
    if (issue) throw new SalesRequestError(issue);
    const ledger = expenseLedger(db, cafeId, branchId, range);
    const [current, before] = await Promise.all([
      input?.categories === true ? transaction.get(ledger.select("amountNpr", "category")) : expenseLedgerTotal(transaction, ledger),
      previous ? expenseLedgerTotal(transaction, expenseLedger(db, cafeId, branchId, previous)) : null,
    ]);
    const categories: Partial<Record<ExpenseCategory, number>> = {};
    if (typeof current === "number") return { total: current, previous: before, categories };
    let total = 0;
    for (const document of current.docs) {
      const rawCategory = document.get("category");
      const category: ExpenseCategory = typeof rawCategory === "string" && Object.hasOwn(expenseCategories, rawCategory) ? rawCategory as ExpenseCategory : "other";
      const amount = nprToPaisa(document.get("amountNpr"));
      categories[category] = (categories[category] ?? 0) + amount;
      total += amount;
    }
    return { total, previous: before, categories };
  }, { readOnly: true });
}
