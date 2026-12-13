"use client";

import { useCallback } from "react";
import { ReportControls } from "@/components/analytics/ReportControls";
import { AnalyticsErrorState, AnalyticsLoading, MetricGrid, NoAnalyticsBranch } from "@/components/analytics/ReportPresentation";
import { ReportChart } from "@/components/analytics/ReportChart";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAnalyticsBranch, useAnalyticsDates } from "@/hooks/useAnalyticsFilters";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { useAuth } from "@/providers/AuthProvider";
import { estimatedGrossMarginPercent } from "@/services/analytics";
import { readExpenseAnalytics, readProfitPeriod } from "@/services/analyticsReports";
import { expenseCategories, type ExpenseCategory } from "@/types/coreDomain";
import { incompleteCostMessage, salesLessExpensesLabel } from "@/utils/financialReconciliation";
import { formatAnalyticsRange, integerLabel } from "@/utils/analyticsView";

function profitTotals({ netSalesPaisa, cost }: Awaited<ReturnType<typeof readProfitPeriod>>, expenses: number) {
  return { net: netSalesPaisa, expenses, cost, salesLessExpensesPaisa: netSalesPaisa - expenses };
}

export function ProfitAnalyticsPage() {
  const { user } = useAuth();
  const branch = useAnalyticsBranch();
  const dates = useAnalyticsDates();
  const { scope } = branch;
  const { range, previous } = dates;
  const read = useCallback(async () => {
    if (!scope || !user) return null;
    const [current, before, expenses] = await Promise.all([
      readProfitPeriod(user, scope, range), previous ? readProfitPeriod(user, scope, previous) : null,
      readExpenseAnalytics(user, scope, range, previous, true),
    ]);
    return { totals: profitTotals(current, expenses.total),
      prior: before && expenses.previous !== null ? profitTotals(before, expenses.previous) : null,
      empty: !current.hasSales && expenses.total === 0, categories: expenses.categories };
  }, [previous, range, scope, user]);
  const state = useWorkspaceRead(read);
  const totals = state.data?.totals;
  const prior = state.data?.prior;
  const costIssue = totals && incompleteCostMessage(totals.cost.status);
  const buckets = state.data ? Object.entries(state.data.categories).map(([category, value]) => ({
    label: expenseCategories[category as ExpenseCategory] ?? category, value: value / 100,
  })).filter(({ value }) => value !== 0).sort((a, b) => b.value - a.value) : [];
  return <>
    <PageHeader title="Profit analytics" description="Estimated margins and recorded operating expenses." />
    {scope ? <>
      <ReportControls branch={branch} dates={dates} />
      {state.status === "loading" ? <AnalyticsLoading cards={6} />
        : state.status === "error" ? <AnalyticsErrorState error={state.error} retry={state.retry} />
          : totals && <>
            <MetricGrid comparison={previous ? `vs ${formatAnalyticsRange(previous)}` : undefined} metrics={[
              { label: "Net sales", value: totals.net, prior: prior?.net ?? null, unit: "money" },
              { label: "Estimated food cost", value: totals.cost.foodCostPaisa, prior: prior?.cost.foodCostPaisa ?? null, unit: "money" },
              { label: "Estimated gross profit", value: totals.cost.grossProfitPaisa, prior: prior?.cost.grossProfitPaisa ?? null, unit: "money" },
              { label: "Recorded expenses", value: totals.expenses, prior: prior?.expenses ?? null, unit: "money" },
              { label: salesLessExpensesLabel, value: totals.salesLessExpensesPaisa, prior: prior?.salesLessExpensesPaisa ?? null, unit: "money" },
              { label: "Estimated gross margin", value: totals.cost.grossProfitPaisa === null ? null : estimatedGrossMarginPercent(totals.cost.grossProfitPaisa, totals.net), unit: "percent" },
              { label: "Cost Coverage", value: totals.cost.coverage, unit: "percent", help: "Sold units with cost snapshots divided by all sold units" },
            ]} />
            {costIssue && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              {costIssue} Estimated gross profit is unavailable.
            </p>}
            <details className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
              <summary className="cursor-pointer font-semibold text-slate-950">About profit estimates</summary>
              <p className="mt-2">Estimated gross profit subtracts estimated food cost from net sales. The expense-based figure uses the recorded expense ledger. Inventory purchases appear separately in Inventory Analytics. All branches includes cafe-wide expenses once.</p>
              {!!totals.cost.missingUnits && <p className="mt-2">{totals.cost.missingUnits === 1
                ? "1 sold unit has no cost estimate." : `${integerLabel.format(totals.cost.missingUnits)} sold units have missing cost estimates.`}</p>}
            </details>
            {buckets.length > 0 ? <ReportChart title="Expenses by category" description="Recorded expenses in NPR" data={buckets} bars />
              : <EmptyState title={state.data?.empty ? "No sales or expenses for this period." : "No recorded expenses for this period."}
                description="Recorded costs will appear here for the selected dates and branch." className="min-h-40 py-7" />}
          </>}
    </> : <NoAnalyticsBranch />}
  </>;
}
