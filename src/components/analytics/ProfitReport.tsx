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
import { readDailySales, readExpenseAnalytics, readProfitPeriod } from "@/services/analyticsReports";
import type { ProfitAnalytics, SalesTotals } from "@/types/analytics";
import { expenseCategories, type ExpenseCategory } from "@/types/coreDomain";
import { costCoverage } from "@/utils/menuCost";
import { formatAnalyticsRange, integerLabel, sumSales } from "@/utils/analyticsView";

function profitTotals(rows: ProfitAnalytics[], sales: SalesTotals, expenses: number) {
  const net = sales.netSalesPaisa;
  const costRevenue = rows.reduce((sum, row) => sum + row.revenuePaisa, 0);
  const missingCost = rows.length && costRevenue === net ? rows.reduce((sum, row) => sum + row.unknownCostUnits, 0) : sales.itemQuantity;
  const coverage = costCoverage(sales.itemQuantity, missingCost);
  const food = coverage ? rows.reduce((sum, row) => sum + row.estimatedFoodCostPaisa, 0) : null;
  return { net, expenses, coverage, missingCost, food, gross: food === null ? null : net - food, netIncome: net - expenses };
}

export function ProfitAnalyticsPage() {
  const { user } = useAuth();
  const branch = useAnalyticsBranch();
  const dates = useAnalyticsDates();
  const { scope } = branch;
  const { range, previous } = dates;
  const read = useCallback(async () => {
    if (!scope || !user) return null;
    const [rows, before, sales, priorSales, expenses] = await Promise.all([
      readProfitPeriod(scope, range), previous ? readProfitPeriod(scope, previous) : [], readDailySales(scope, range),
      previous ? readDailySales(scope, previous) : [], readExpenseAnalytics(user, scope, range, previous, true),
    ]);
    return { totals: profitTotals(rows, sumSales(sales), expenses.total),
      prior: expenses.previous === null ? null : profitTotals(before, sumSales(priorSales), expenses.previous),
      empty: !sales.length && expenses.total === 0, categories: expenses.categories };
  }, [previous, range, scope, user]);
  const state = useWorkspaceRead(read);
  const totals = state.data?.totals;
  const prior = state.data?.prior;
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
              { label: "Estimated food cost", value: totals.food, prior: prior?.food ?? null, unit: "money" },
              { label: "Estimated gross profit", value: totals.gross, prior: prior?.gross ?? null, unit: "money" },
              { label: "Recorded expenses", value: totals.expenses, prior: prior?.expenses ?? null, unit: "money" },
              { label: "Net income", value: totals.netIncome, prior: prior?.netIncome ?? null, unit: "money" },
              { label: "Estimated gross margin", value: totals.gross === null ? null : estimatedGrossMarginPercent(totals.gross, totals.net), unit: "percent" },
              { label: "Cost Coverage", value: totals.coverage, unit: "percent", help: "Sold units with cost snapshots divided by all sold units" },
            ]} />
            {totals.missingCost > 0 && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              {totals.gross === null ? "A profit estimate requires recorded cost data." : "Estimated profit may be overstated because cost data is incomplete."}
            </p>}
            <details className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
              <summary className="cursor-pointer font-semibold text-slate-950">About profit estimates</summary>
              <p className="mt-2">Estimated gross profit subtracts recorded food cost from net sales. Net income subtracts recorded expenses from net sales. All branches includes cafe-wide expenses once.</p>
              {totals.missingCost > 0 && <p className="mt-2">{totals.missingCost === 1
                ? "1 sold unit has no cost estimate." : `${integerLabel.format(totals.missingCost)} sold units have missing cost estimates.`}</p>}
            </details>
            {buckets.length > 0 ? <ReportChart title="Expenses by category" description="Recorded expenses in NPR" data={buckets} bars />
              : <EmptyState title={state.data?.empty ? "No sales or expenses for this period." : "No recorded expenses for this period."}
                description="Recorded costs will appear here for the selected dates and branch." className="min-h-40 py-7" />}
          </>}
    </> : <NoAnalyticsBranch />}
  </>;
}
