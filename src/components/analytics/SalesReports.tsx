"use client";

import Link from "next/link";
import { ArrowUpRight, ChartNoAxesCombined } from "lucide-react";
import { useCallback, useState } from "react";
import { ReportChart } from "@/components/analytics/ReportChart";
import { ReportControls } from "@/components/analytics/ReportControls";
import { AnalyticsErrorState, AnalyticsLoading, AnalyticsLocked, MetricGrid, NoAnalyticsBranch, NoSales } from "@/components/analytics/ReportPresentation";
import { SelectField } from "@/components/operations/Fields";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { buttonStyles } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/SubscriptionDetails";
import { useAnalyticsBranch, useAnalyticsDates } from "@/hooks/useAnalyticsFilters";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { averagePaisa, canReadAnalytics, type AnalyticsReadScope } from "@/services/analytics";
import { readDailySales, readHourlySales, readSalesTotalsPeriod } from "@/services/analyticsReports";
import type { SalesTotals } from "@/types/analytics";
import { paymentMethods } from "@/types/sales";
import {
  dailyTrend, formatAnalyticsDate, formatAnalyticsRange, formatPaisa, hourlyTrend, integerLabel, paymentKeys,
  shiftAnalyticsDay, sumSales,
} from "@/utils/analyticsView";

function SalesChart({ trend, title = "Sales over time" }: { trend: ReturnType<typeof dailyTrend>; title?: string }) {
  return <ReportChart title={title} description="Net sales in NPR by business date" data={trend} />;
}

type BreakdownRow = { name: string; orders: number; value: number };

export function RevenueBreakdown({ title, rows, description }: { title: string; rows: BreakdownRow[]; description?: string }) {
  const total = rows.reduce((sum, item) => sum + item.value, 0);
  return <section aria-label={title}>
    <Card className="h-full border-slate-200">
      <CardHeader className="pb-3">
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.map(({ name, orders, value }) => (
          <div key={name} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-sm">
              <div className="min-w-0"><p className="font-medium text-slate-800">{name}</p><p className="text-xs text-slate-600">{integerLabel.format(orders)} {orders === 1 ? "order" : "orders"}</p></div>
              <span className="shrink-0 font-semibold tabular-nums">{formatPaisa(value)}</span>
            </div>
            <div className="h-1.5 rounded-full bg-red-50" aria-hidden="true">
              <div className="h-full rounded-full bg-red-700" style={{ width: `${total ? (value / total) * 100 : 0}%` }} />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  </section>;
}

function HourlySales({ scope, trend }: { scope: AnalyticsReadScope; trend: ReturnType<typeof dailyTrend> }) {
  const days = trend.filter((day) => day.orders > 0);
  const [chosen, choose] = useState("");
  const day = days.some((item) => item.date === chosen) ? chosen : days.at(-1)?.date ?? "";
  if (!day) return null;
  return <div className="space-y-3">
    <div className="max-w-60">
      <SelectField label="Hourly sales date" value={day} onChange={(event) => choose(event.target.value)}
        options={days.map(({ date }) => ({ value: date, label: formatAnalyticsDate(date) }))} />
    </div>
    <HourlyChart cafeId={scope.cafeId} branchId={scope.branchId} day={day} />
  </div>;
}

function HourlyChart({ cafeId, branchId, day }: AnalyticsReadScope & { day: string }) {
  const read = useCallback(() => readHourlySales({ cafeId, branchId }, day), [branchId, cafeId, day]);
  const state = useWorkspaceRead(read);
  if (state.status === "loading") return <AnalyticsLoading label="Loading hourly sales" />;
  if (state.status === "error") return <AnalyticsErrorState error={state.error} retry={state.retry} />;
  if (!state.data?.length) return <NoSales description="Hourly totals are unavailable for this business date." />;
  const points = hourlyTrend(state.data);
  const peak = points.reduce((best, point) => point.value > best.value || (point.value === best.value && point.orders > best.orders) ? point : best);
  return <ReportChart title="Hourly sales" bars description={`Peak hour starts at ${peak.label} · ${formatPaisa(Math.round(peak.value * 100))} net sales`} data={points} />;
}

function overviewMetrics(today: SalesTotals, prior: SalesTotals | null) {
  return [
    { label: "Net sales", value: today.netSalesPaisa, prior: prior?.netSalesPaisa ?? null, unit: "money" as const },
    { label: "Orders", value: today.orderCount, prior: prior?.orderCount ?? null },
    { label: "Customer visits", value: today.customerLinkedOrderCount, prior: prior?.customerLinkedOrderCount ?? null, help: "Linked-customer checkouts" },
    { label: "Bills", value: today.billCount, prior: prior?.billCount ?? null },
    { label: "Average order value", value: averagePaisa(today.netSalesPaisa, today.orderCount),
      prior: prior ? averagePaisa(prior.netSalesPaisa, prior.orderCount) : null, unit: "money" as const },
    { label: "Discounts", value: today.discountPaisa, prior: prior?.discountPaisa ?? null, unit: "money" as const },
  ];
}

export function BusinessOverview() {
  const workspace = useCafeWorkspace();
  const { role } = useAuth();
  const branch = useAnalyticsBranch();
  const dates = useAnalyticsDates();
  const allowed = canReadAnalytics("daily", role, workspace?.plan ?? null, workspace?.hasEntitlements ?? false);
  const { scope } = branch;
  const { range, today } = dates;
  const yesterday = shiftAnalyticsDay(today, -1);
  const read = useCallback(async () => {
    if (!scope || !allowed) return null;
    const missing = [yesterday, today].filter((day) => day < range.from || day > range.through);
    const [rows, extraRows] = await Promise.all([
      readDailySales(scope, range),
      missing.length ? readDailySales(scope, { from: missing[0], through: missing[missing.length - 1] }) : [],
    ]);
    const combined = [...rows, ...extraRows];
    const yesterdayRows = combined.filter((row) => row.businessDate === yesterday);
    return {
      today: sumSales(combined.filter((row) => row.businessDate === today)),
      yesterday: yesterdayRows.length ? sumSales(yesterdayRows) : null,
      trend: dailyTrend(rows, range),
      hasSales: rows.some(({ orderCount }) => orderCount > 0),
    };
  }, [allowed, range, scope, today, yesterday]);
  const state = useWorkspaceRead(read);
  return <>
    <PageHeader title="Business overview"
      description={workspace ? `${workspace.activeCafe.name} · ${formatAnalyticsDate(today)}` : undefined}
      actions={allowed && <Link href="/analytics/sales" className={buttonStyles({ variant: "outline" })}>Sales analytics <ArrowUpRight size={16} /></Link>} />
    {workspace?.activeCafe.status === "pending" && <p className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-900">This cafe is pending review by the platform team.</p>}
    {!allowed ? <AnalyticsLocked /> : !scope ? <NoAnalyticsBranch /> : <>
      <ReportControls branch={branch} dates={dates} />
      {state.status === "loading" ? <AnalyticsLoading cards={6} />
        : state.status === "error" ? <AnalyticsErrorState error={state.error} retry={state.retry} />
          : state.data && (
            <>
              <section aria-label="Today's performance" className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-lg font-semibold">Today&apos;s performance</h2><p className="text-sm text-slate-600">{branch.label} · Nepal time</p>
                </div>
                <MetricGrid metrics={overviewMetrics(state.data.today, state.data.yesterday)} comparison="vs yesterday" />
              </section>
              {state.data.hasSales ? <SalesChart title="Sales trend" trend={state.data.trend} /> : <NoSales />}
              <Link href="/business-insights" className={buttonStyles({ variant: "outline" })}>
                <ChartNoAxesCombined size={16} /> Business insights <ArrowUpRight size={14} />
              </Link>
            </>
          )}
    </>}
    {workspace && role === "cafe_owner" && <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
      <div><h2 className="font-semibold">Current subscription</h2><p className="text-sm text-slate-600">{workspace.plan?.name ?? "No plan assigned"}</p></div>
      <div className="flex items-center gap-3"><StatusBadge status={workspace.subscription?.status} />
        <Link href="/subscription" className="text-sm font-medium text-red-700 underline-offset-4 hover:underline">View subscription</Link>
      </div>
    </section>}
  </>;
}

export function SalesAnalyticsPage() {
  const branch = useAnalyticsBranch();
  const dates = useAnalyticsDates();
  const { scope } = branch;
  const { range, previous } = dates;
  const read = useCallback(async () => {
    if (!scope) return null;
    const [rows, before] = await Promise.all([readDailySales(scope, range), previous ? readSalesTotalsPeriod(scope, previous) : []]);
    return { totals: sumSales(rows), prior: before.length ? sumSales(before) : null, trend: dailyTrend(rows, range) };
  }, [previous, range, scope]);
  const state = useWorkspaceRead(read);
  const totals = state.data?.totals;
  const prior = state.data?.prior ?? null;
  const previousLabel = previous ? `vs ${formatAnalyticsRange(previous)}` : undefined;
  return <>
    <PageHeader title="Sales analytics" description="Completed sales, payment mix, and order activity." />
    {scope ? <>
      <ReportControls branch={branch} dates={dates} />
      {state.status === "loading" ? <AnalyticsLoading cards={6} />
        : state.status === "error" ? <AnalyticsErrorState error={state.error} retry={state.retry} />
          : totals && state.data && <>
            <MetricGrid comparison={previousLabel} metrics={[
              { label: "Gross sales", value: totals.grossSalesPaisa, prior: prior?.grossSalesPaisa ?? null, unit: "money" },
              { label: "Net sales", value: totals.netSalesPaisa, prior: prior?.netSalesPaisa ?? null, unit: "money" },
              { label: "Orders", value: totals.orderCount, prior: prior?.orderCount ?? null },
              { label: "Bills", value: totals.billCount, prior: prior?.billCount ?? null },
              { label: "Average order value", value: averagePaisa(totals.netSalesPaisa, totals.orderCount),
                prior: prior ? averagePaisa(prior.netSalesPaisa, prior.orderCount) : null, unit: "money" },
              { label: "Discounts", value: totals.discountPaisa, prior: prior?.discountPaisa ?? null, unit: "money" },
              { label: "Items sold", value: totals.itemQuantity, prior: prior?.itemQuantity ?? null },
            ]} />
            {totals.orderCount > 0 ? <>
              <div className="grid min-w-0 gap-4 xl:grid-cols-2">
                <SalesChart trend={state.data.trend} />
                <ReportChart title="Orders over time" description="Completed orders by business date" money={false}
                  data={state.data.trend.map(({ label, orders }) => ({ label, value: orders }))} />
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <RevenueBreakdown title="Dine-in vs takeaway" rows={[
                  { name: "Dine-in", value: totals.dineInSalesPaisa, orders: totals.dineInOrderCount },
                  { name: "Takeaway", value: totals.takeawaySalesPaisa, orders: totals.takeawayOrderCount },
                ]} />
                <RevenueBreakdown title="Payment methods" rows={paymentKeys.map((method) => ({
                  name: paymentMethods[method], value: totals.payments[method]?.salesPaisa ?? 0, orders: totals.payments[method]?.orderCount ?? 0,
                }))} />
              </div>
              <HourlySales scope={scope} trend={state.data.trend} />
            </> : <NoSales />}
          </>}
    </> : <NoAnalyticsBranch />}
  </>;
}
