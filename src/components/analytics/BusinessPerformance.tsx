"use client";

import { useCallback, useEffect, useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AnalyticsErrorState, AnalyticsLoading } from "@/components/analytics/ReportPresentation";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { isBranchRestricted } from "@/config/roles";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { postSale } from "@/services/sales";
import type { BusinessPerformanceReport, PerformanceTotals } from "@/types/businessPerformance";
import { formatAnalyticsDate, formatAnalyticsRange, formatPaisa, historyStart, integerLabel, orderTypeBreakdown, paymentBreakdown, type AnalyticsRange } from "@/utils/analyticsView";
import { performanceChange, performancePresets, validatePerformanceRange, type PerformancePreset } from "@/utils/businessPerformance";
import { incompleteCostMessage, salesLessExpensesLabel } from "@/utils/financialReconciliation";
import { nepalDateInput } from "@/utils/nepalDate";

const inputStyle = "w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950";
const panel = "min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5";
const shortDate = new Intl.DateTimeFormat("en-NP", { timeZone: "UTC", day: "numeric", month: "short" });
const monthLabel = new Intl.DateTimeFormat("en-NP", { timeZone: "UTC", month: "short", year: "numeric" });
const compact = new Intl.NumberFormat("en-NP", { notation: "compact", maximumFractionDigits: 1 });
const mainMetrics = {
  netSalesPaisa: "Net sales", expensesPaisa: "Recorded expenses", salesLessExpensesPaisa: salesLessExpensesLabel,
  orders: "Orders", averageOrderPaisa: "Average order value",
} as const;
const costMetrics = { foodCostPaisa: "Estimated food cost", grossProfitPaisa: "Estimated gross profit" } as const;
const series = [
  { key: "netSalesPaisa", name: "Net sales", color: "#0369a1" },
  { key: "expensesPaisa", name: "Recorded expenses", color: "#b45309", dash: "6 4" },
  { key: "salesLessExpensesPaisa", name: salesLessExpensesLabel, color: "#047857", dash: "2 3" },
] as const;

type Filters = { preset: PerformancePreset; branch: string; custom: AnalyticsRange };
function savedFilters(key: string, today: string, earliest?: string): Filters {
  const fallback: Filters = { preset: "today", branch: "", custom: { from: today, through: today } };
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? "null") as Filters | null;
    if (saved && Object.hasOwn(performancePresets, saved.preset) && typeof saved.branch === "string"
      && !validatePerformanceRange(saved.custom, today, saved.preset === "custom" ? earliest : undefined)) return saved;
  } catch { /* Preferences are optional when browser storage is unavailable. */ }
  return fallback;
}

export function BusinessPerformance({ cafeId }: { cafeId: string }) {
  const { user, role, activeMembership } = useAuth();
  const workspace = useCafeWorkspace();
  const [today, setToday] = useState(() => nepalDateInput(new Date()));
  useEffect(() => {
    const timer = window.setInterval(() => setToday(nepalDateInput(new Date())), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const earliest = historyStart(today, workspace?.plan?.limits.analyticsHistoryMonths ?? null);
  const storageKey = `tastetrack:performance:${cafeId}:${user?.uid}`;
  const [filters, setFilters] = useState(() => savedFilters(storageKey, today, earliest));
  const [selecting, setSelecting] = useState(filters.preset);
  const [draft, setDraft] = useState(filters.custom);
  const [error, setError] = useState("");
  const canConsolidate = (role === "cafe_owner" || role === "cafe_admin") && !isBranchRestricted(activeMembership);
  const branch = workspace?.branches.some(({ id }) => id === filters.branch) ? filters.branch
    : canConsolidate ? "" : workspace?.activeBranch?.id ?? workspace?.branches[0]?.id ?? "";
  const { preset, custom: { from, through } } = filters;
  const rangeIssue = preset === "custom" ? validatePerformanceRange({ from, through }, today, earliest) : null;
  const read = useCallback(() => {
    if (rangeIssue || !user || (!canConsolidate && !branch)) return Promise.resolve(null);
    return postSale<BusinessPerformanceReport>(user, "/api/analytics/performance", {
      cafeId, branchId: branch || null, preset, from: preset === "custom" ? from : today, through,
    });
  }, [user, canConsolidate, cafeId, branch, preset, from, through, today, rangeIssue]);
  const state = useWorkspaceRead(read);
  const report = state.data;
  function apply(next: Filters) {
    setFilters(next);
    try { sessionStorage.setItem(storageKey, JSON.stringify(next)); }
    catch { /* The selection remains usable in the current view. */ }
  }
  return <section aria-labelledby="business-performance-heading" className="min-w-0 space-y-4">
    <div className={panel}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h2 id="business-performance-heading" className="text-lg font-semibold text-slate-950">Business Performance Dashboard</h2>
          <p className="mt-1 text-sm text-slate-600">
            {report?.range ? formatAnalyticsRange(report.range) + " · " : ""}Nepal time
          </p>
        </div>
        <div className="grid min-w-0 grid-cols-2 gap-3 lg:w-[22rem]">
          <label className="grid min-w-0 gap-1 text-sm font-medium">Period
            <select aria-label="Performance period" className={inputStyle} value={selecting} onChange={(event) => {
              const choice = event.target.value as PerformancePreset;
              setError("");
              setSelecting(choice);
              if (choice !== "custom") apply({ ...filters, preset: choice });
            }}>{Object.entries(performancePresets).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          </label>
          <label className="grid min-w-0 gap-1 text-sm font-medium">Branch
            <select aria-label="Performance branch" className={inputStyle} value={branch} onChange={(event) => apply({ ...filters, branch: event.target.value })}>
              {canConsolidate && <option value="">All Branches</option>}
              {workspace?.branches.map(({ id, name, status }) => <option key={id} value={id}>{name}{status === "inactive" ? " · Inactive" : ""}</option>)}
            </select>
          </label>
        </div>
      </div>
      {selecting === "custom" && <form className="mt-4 space-y-2 border-t border-slate-200 pt-4" noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const issue = validatePerformanceRange(draft, today, earliest);
          setError(issue ?? "");
          if (!issue) apply({ ...filters, preset: "custom", custom: draft });
        }}>
        <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          {(["from", "through"] as const).map((key) => <label className="grid min-w-0 gap-1 text-sm font-medium" key={key}>
            {key === "from" ? "From" : "To"}
            <input type="date" className={inputStyle} value={draft[key]} min={earliest} max={today} required aria-invalid={Boolean(error)}
              aria-describedby={error ? "performance-dates-error" : undefined} onChange={(event) => {
                setDraft({ ...draft, [key]: event.target.value }); setError("");
              }} />
          </label>)}
          <Button type="submit" className="col-span-2 sm:col-span-1">Apply</Button>
        </div>
        {error && <p id="performance-dates-error" role="alert" className="text-sm text-red-800">{error}</p>}
      </form>}
    </div>
    <div aria-busy={state.status === "loading"} className="min-w-0 space-y-4">
      {rangeIssue ? <p role="status" className="text-sm text-slate-700">{rangeIssue}</p>
        : state.status === "loading" ? <AnalyticsLoading cards={5} label="Loading business performance" />
        : state.status === "error" ? <AnalyticsErrorState error={state.error} retry={state.retry} />
          : report && (report.range ? <PerformanceResults report={report} />
            : <EmptyState title="This period is outside your plan’s analytics history" description="Choose a more recent period to see your results." />)}
    </div>
  </section>;
}

function signed(value: number, format: (amount: number) => string) {
  return `${value < 0 ? "−" : value > 0 ? "+" : ""}${format(Math.abs(value))}`;
}

function PerformanceMetrics({ report, labels }: { report: BusinessPerformanceReport; labels: Partial<Record<keyof PerformanceTotals, string>> }) {
  const hasPrior = Boolean(report.previous && (report.previous.orders || report.previous.expensesPaisa));
  return <dl className={`grid grid-cols-2 gap-3 md:grid-cols-3 ${labels === mainMetrics ? "xl:grid-cols-5" : "md:max-w-xl"}`}>
    {(Object.keys(labels) as (keyof PerformanceTotals)[]).map((key) => {
      const current = report.totals[key];
      if (current === null) return null;
      const previous = report.previous?.[key] ?? null;
      const format = key === "orders" ? (amount: number) => integerLabel.format(amount) : formatPaisa;
      const change = performanceChange(current, previous, hasPrior);
      return <div key={key} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <dt className="text-sm font-medium text-slate-600">{labels[key]}</dt>
        <dd className="mt-1 break-words text-lg font-semibold tabular-nums sm:text-xl">{format(current)}</dd>
        <dd className="mt-2 space-y-1 text-xs text-slate-600">
          {previous !== null && <span className="block">Previous {format(previous)}</span>}
          {change.absolute !== null && (change.label !== "No prior data" || change.absolute !== 0) &&
            <span className="block font-medium text-slate-800">Change {signed(change.absolute, format)}
              {change.percentage !== null && ` (${signed(change.percentage, (amount) => `${amount.toFixed(1)}%`)})`}</span>}
          {change.label && <span className="block">{change.label}</span>}
        </dd>
        {key === "grossProfitPaisa" && <dd className="mt-1 text-xs text-slate-600">Uses recorded cost estimates</dd>}
      </div>;
    })}
  </dl>;
}

function pointLabel(key: string, abbreviated = false) {
  const [date, hour] = key.split("T");
  if (date.length === 7) return monthLabel.format(new Date(`${date}-01T00:00:00Z`));
  const label = abbreviated ? shortDate.format(new Date(`${date}T00:00:00Z`)) : formatAnalyticsDate(date);
  return hour ? `${label} · ${hour === "date" ? "Date only" : `${hour}:00`}` : label;
}

function FinancialTrend({ report }: { report: BusinessPerformanceReport }) {
  const singleDay = report.range?.from === report.range?.through;
  const tick = (key: string) => singleDay && key.includes("T")
    ? key.endsWith("Tdate") ? "Date only" : `${key.split("T")[1]}:00`
    : report.granularity === "hourly" ? key.endsWith("Tdate") ? "Date only" : `${key.slice(-2)}:00` : pointLabel(key, true);
  return <section className={panel} aria-labelledby="financial-trend">
    <h3 id="financial-trend" className="font-semibold">Financial trend</h3>
    <p className="mt-1 text-sm text-slate-600">
      {report.granularity[0].toUpperCase() + report.granularity.slice(1)} totals in NPR
      {report.granularity === "hourly" && !singleDay ? " · Nepal time, with dates in the tooltip" : ""}
    </p>
    {!report.reconciledHourly && <p className="mt-1 text-sm text-slate-600">Daily totals are shown because hourly sales coverage is incomplete.</p>}
    {report.dailyExpenseBuckets && <p className="mt-1 text-sm text-slate-600">Expenses recorded with a date only appear in a separate bucket for that day.</p>}
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-700">
      {series.map(({ key, name, color }) => <li className="flex items-center gap-2" key={key}>
        <span className="size-2.5 rounded-full" style={{ background: color }} aria-hidden="true" />{name}
      </li>)}
    </ul>
    <div className="mt-3 h-60 min-w-0 overflow-hidden sm:h-72">
      <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 480, height: 240 }}>
        <ComposedChart data={report.trend} margin={{ top: 7, right: 15, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="key" tickFormatter={tick} minTickGap={35} tick={{ fill: "#475569", fontSize: 11 }} />
          <YAxis width={48} tickFormatter={(value) => compact.format(value / 100)} tick={{ fill: "#475569", fontSize: 11 }} />
          <Tooltip labelFormatter={(key) => pointLabel(String(key))} formatter={(value) => formatPaisa(Number(value))} />
          {series.map(({ key, name, color, ...style }) => report.trend.length === 1
            ? <Bar key={key} dataKey={key} name={name} fill={color} maxBarSize={36} isAnimationActive={false} />
            : <Line key={key} dataKey={key} name={name} stroke={color} strokeWidth={2}
              strokeDasharray={"dash" in style ? style.dash : undefined} dot={false} isAnimationActive={false} />)}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer font-medium text-sky-800">View chart data</summary>
      <div className="mt-2 max-h-80 overflow-auto" role="region" aria-label="Financial trend data" tabIndex={0}>
        <table className="w-full text-left tabular-nums">
          <thead className="sticky top-0 bg-slate-50"><tr>
            <th className="p-2" scope="col">Period</th>
            {series.map(({ key, name }) => <th className="p-2 text-right" key={key} scope="col">{name}</th>)}
          </tr></thead>
          <tbody className="divide-y divide-slate-200">{report.trend.map((point) => <tr key={point.key}>
            <th scope="row" className="p-2 font-medium">{pointLabel(point.key)}</th>
            {series.map(({ key }) => <td className="p-2 text-right" key={key}>{formatPaisa(point[key])}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
    </details>
  </section>;
}

function PerformanceResults({ report }: { report: BusinessPerformanceReport }) {
  const { sales, totals, bestSales, highestExpense, bestProduct, topCustomer } = report;
  const costIssue = report.cost && incompleteCostMessage(report.cost.status);
  const highlights = [
    bestSales && { label: bestSales.key.includes("T") ? "Best sales hour" : "Best sales day", value: `${pointLabel(bestSales.key)} · ${formatPaisa(bestSales.netSalesPaisa)}` },
    highestExpense && { label: "Highest expense day", value: `${pointLabel(highestExpense.key)} · ${formatPaisa(highestExpense.expensesPaisa)}` },
    bestProduct && { label: "Best-selling product", value: `${bestProduct.name} · ${integerLabel.format(bestProduct.units)} sold` },
    topCustomer && { label: "Top customer", value: `${topCustomer.name} · ${formatPaisa(topCustomer.revenuePaisa)}` },
  ].filter((row) => row !== null);
  return <>
    {report.previousRange && <p className="text-sm text-slate-600">Compared with {formatAnalyticsRange(report.previousRange)}</p>}
    <PerformanceMetrics report={report} labels={mainMetrics} />
    {totals.foodCostPaisa !== null && <PerformanceMetrics report={report} labels={costMetrics} />}
    {costIssue && <p role="status" className="text-sm text-amber-900">{costIssue} Estimated gross profit is unavailable.</p>}
    <FinancialTrend report={report} />
    {totals.orders === 0 && totals.expensesPaisa === 0 && <p className="text-sm text-slate-600">No sales or expenses recorded for this period.</p>}
    {(highlights.length > 0 || totals.orders > 0) && <section className={panel} aria-labelledby="performance-highlights">
      <h3 id="performance-highlights" className="font-semibold">Period highlights</h3>
      <dl className="mt-3 grid grid-cols-2 gap-4 lg:grid-cols-3">
        {highlights.map(({ label, value }) => <div className="min-w-0" key={label}>
          <dt className="text-sm text-slate-600">{label}</dt><dd className="break-words text-sm font-semibold">{value}</dd>
        </div>)}
        {totals.orders > 0 && <>
          <div><dt className="text-sm text-slate-600">Order mix</dt>
            <dd><ul className="text-sm font-semibold">{orderTypeBreakdown(sales).map(({ name, orders }) =>
              <li key={name}>{name} · {integerLabel.format(orders)}</li>)}</ul></dd></div>
          <div><dt className="text-sm text-slate-600">Payment method mix</dt>
            <dd><ul className="text-sm font-semibold">{paymentBreakdown(sales).filter(({ orders }) => orders > 0).map(({ name, orders }) =>
              <li key={name}>{name} · {integerLabel.format(orders)}</li>)}</ul></dd></div>
        </>}
      </dl>
    </section>}
  </>;
}
