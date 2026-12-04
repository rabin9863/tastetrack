"use client";

import { useCallback } from "react";
import { ReportControls } from "@/components/analytics/ReportControls";
import { AnalyticsErrorState, AnalyticsLoading, MetricGrid, NoAnalyticsBranch } from "@/components/analytics/ReportPresentation";
import { ReportChart } from "@/components/analytics/ReportChart";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAnalyticsBranch, useAnalyticsDates } from "@/hooks/useAnalyticsFilters";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { estimatedGrossMarginPercent } from "@/services/analytics";
import { readProfitPeriod, readSalesTotalsPeriod } from "@/services/analyticsReports";
import type { ProfitAnalytics } from "@/types/analytics";
import { expenseCategories, type ExpenseCategory } from "@/types/coreDomain";
import { costCoverage } from "@/utils/menuCost";
import { formatAnalyticsRange, integerLabel, sumSales } from "@/utils/analyticsView";

export function profitTotals(rows: readonly ProfitAnalytics[]) {
  const categories: Partial<Record<ExpenseCategory, number>> = {};
  const totals = { net: 0, food: 0, gross: 0, expenses: 0, operating: 0, missingCost: 0 };
  for (const row of rows) {
    totals.net += row.revenuePaisa;
    totals.food += row.estimatedFoodCostPaisa;
    totals.gross += row.estimatedGrossProfitPaisa;
    totals.expenses += row.totalExpensePaisa;
    totals.operating += row.estimatedOperatingResultPaisa;
    totals.missingCost += row.unknownCostUnits;
    for (const [category, amount] of Object.entries(row.expenseByCategoryPaisa ?? {}) as [ExpenseCategory, number][]) {
      categories[category] = (categories[category] ?? 0) + amount;
    }
  }
  return { ...totals, categories };
}

export function ProfitAnalyticsPage() {
  const branch = useAnalyticsBranch();
  const dates = useAnalyticsDates();
  const { scope } = branch;
  const { range, previous } = dates;
  const read = useCallback(async () => {
    if (!scope) return null;
    const [rows, before, sales] = await Promise.all([
      readProfitPeriod(scope, range), previous ? readProfitPeriod(scope, previous) : [], readSalesTotalsPeriod(scope, range),
    ]);
    const totals = profitTotals(rows);
    return { totals, prior: before.length ? profitTotals(before) : null, empty: !rows.length,
      coverage: costCoverage(sumSales(sales).itemQuantity, totals.missingCost) };
  }, [previous, range, scope]);
  const state = useWorkspaceRead(read);
  const totals = state.data?.totals;
  const prior = state.data?.prior;
  const buckets = totals ? Object.entries(totals.categories).map(([category, value]) => ({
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
              { label: "Estimated operating result", value: totals.operating, prior: prior?.operating ?? null, unit: "money" },
              { label: "Gross margin", value: estimatedGrossMarginPercent(totals.gross, totals.net), unit: "percent" },
              { label: "Cost Coverage", value: state.data?.coverage ?? null, unit: "percent", help: "Sold units with cost snapshots divided by all sold units" },
            ]} />
            {totals.missingCost > 0 && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Estimated profit may be overstated because cost data is incomplete.
            </p>}
            <details className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
              <summary className="cursor-pointer font-semibold text-slate-950">About profit estimates</summary>
              <p className="mt-2">Estimated gross profit subtracts the recorded food cost from net sales. Estimated operating result subtracts recorded expenses from net sales. All branches includes cafe-wide expenses once.</p>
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
