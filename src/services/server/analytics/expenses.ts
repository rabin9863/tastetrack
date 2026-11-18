import { FieldValue, type Firestore, type Transaction } from "firebase-admin/firestore";
import type { AnalyticsScope } from "@/types/analytics";
import type { ExpenseCategory } from "@/types/coreDomain";
import { nprToPaisa } from "@/utils/saleMath";
import { aggregateDocument, increments, profitPeriods, zeroProfitMetrics } from "./records";

export interface ExpenseContribution extends AnalyticsScope {
  category: ExpenseCategory;
  expenseDate: Date;
  amountNpr: number;
}

export function applyExpenseAnalytics(
  transaction: Transaction, db: Firestore, previous: ExpenseContribution | null, next: ExpenseContribution | null,
) {
  const changes = new Map<string, {
    ref: ReturnType<typeof aggregateDocument>; scope: AnalyticsScope; period: ReturnType<typeof profitPeriods>[number];
    amount: number; categories: Partial<Record<ExpenseCategory, number>>;
  }>();
  function add(contribution: ExpenseContribution | null, sign: number) {
    if (!contribution) return;
    const { cafeId, branchId, category, expenseDate, amountNpr } = contribution;
    const scope = { cafeId, branchId };
    const value = sign * nprToPaisa(amountNpr);
    for (const period of profitPeriods(expenseDate)) {
      const ref = aggregateDocument(db, "profit", scope, period.periodType, period.periodKey);
      const delta = changes.get(ref.id) ?? { ref, scope, period, amount: 0, categories: {} };
      delta.amount += value;
      delta.categories[category] = (delta.categories[category] ?? 0) + value;
      changes.set(ref.id, delta);
    }
  }
  add(previous, -1);
  add(next, 1);
  for (const { ref, scope, period, amount, categories } of changes.values()) {
    const nonZero = Object.fromEntries(Object.entries(categories).filter(([, value]) => value !== 0));
    if (!amount && !Object.keys(nonZero).length) continue;
    transaction.set(ref, {
      ...scope, ...period, updatedAt: FieldValue.serverTimestamp(),
      ...increments({ ...zeroProfitMetrics, totalExpensePaisa: amount, estimatedOperatingResultPaisa: -amount }),
      expenseByCategoryPaisa: increments(nonZero),
    }, { merge: true });
  }
}
