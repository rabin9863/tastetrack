"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { AnalyticsErrorState, AnalyticsLoading, MetricGrid } from "@/components/analytics/ReportPresentation";
import { SelectField } from "@/components/operations/Fields";
import { OperationsList } from "@/components/operations/OperationsList";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useAdvancedAnalytics } from "@/hooks/useAdvancedAnalytics";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import type { AnalyticsReadScope } from "@/services/analytics";
import { postSale } from "@/services/sales";
import { menuRecommendations, rfmSegments, type MenuEngineeringReport, type MenuQuadrant, type RfmReport, type RfmRow, type RfmSegment } from "@/utils/advancedAnalytics";
import { formatAnalyticsDate, formatPaisa, integerLabel, type AnalyticsRange } from "@/utils/analyticsView";

const pageSize = 20;

export function useReportPage<T>(rows: readonly T[]) {
  const [selected, select] = useState(1);
  const page = Math.min(selected, Math.max(1, Math.ceil(rows.length / pageSize)));
  return {
    page,
    rows: rows.slice((page - 1) * pageSize, page * pageSize),
    next: page * pageSize < rows.length ? () => select(page + 1) : undefined,
    previous: page > 1 ? () => select(page - 1) : undefined,
    reset: () => select(1),
  };
}

const segmentOptions = Object.keys(rfmSegments).map((value) => ({ value, label: value }));
const customerColumns = (branchId?: string | null) => [
  { label: "Customer", cell: (row: RfmRow) => <Link className="text-red-700 underline" href={{ pathname: `/customers/${row.id}`, query: branchId ? { branch: branchId } : undefined }}>{row.name}</Link> },
  { label: "Last visit", cell: (row: RfmRow) => formatAnalyticsDate(row.lastVisit) },
  { label: "Orders", cell: (row: RfmRow) => row.orders },
  { label: "Spend", cell: (row: RfmRow) => formatPaisa(row.spendPaisa) },
  { label: "R", cell: (row: RfmRow) => row.r },
  { label: "F", cell: (row: RfmRow) => row.f },
  { label: "M", cell: (row: RfmRow) => row.m },
  { label: "Segment", cell: (row: RfmRow) => <span title={rfmSegments[row.segment]}>{row.segment}</span> },
];

export function RfmOverview({ scope }: { scope: AnalyticsReadScope }) {
  const { user } = useAdvancedAnalytics();
  const [segment, setSegment] = useState<RfmSegment | "">("");
  const load = useCallback(() => user ? postSale<RfmReport>(user, "/api/analytics/advanced", { ...scope, kind: "rfm" }) : Promise.resolve(null), [scope, user]);
  const state = useWorkspaceRead(load);
  const rows = state.data?.rows ?? [];
  const table = useReportPage(segment ? rows.filter((row) => row.segment === segment) : rows);
  return <section className="space-y-3" aria-label="RFM Overview">
    <header>
      <h2 className="text-lg font-semibold">RFM Overview</h2>
      <p className="text-sm text-slate-600">Scores use lifetime paid visits and net spend for this branch. Recency uses today’s date in Nepal.</p>
    </header>
    {state.status === "loading" ? <AnalyticsLoading label="Loading RFM scores" /> : state.status === "error"
      ? <AnalyticsErrorState error={state.error} retry={state.retry} /> : <>
        <MetricGrid metrics={([
          ["Champions", "Champions"], ["Loyal", "Loyal Customers"], ["At Risk", "At Risk"], ["Lost", "Lost"],
        ] as const).map(([label, value]) => ({ label, value: rows.filter(({ segment }) => segment === value).length }))} />
        {!!state.data?.unresolved && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {state.data.unresolved} customer records with duplicate phones are awaiting merge. Their scores are withheld.
        </p>}
        <div className="max-w-60"><SelectField label="RFM segment" value={segment} options={[{ value: "", label: "All segments" }, ...segmentOptions]}
          onChange={(event) => { setSegment(event.target.value as RfmSegment | ""); table.reset(); }} /></div>
        <OperationsList {...table} status="ready" retry={state.retry} title="RFM customers" columns={customerColumns(scope.branchId)}
          emptyTitle="No customers in this view" emptyDescription="Customers appear after a paid order is linked to their profile." />
      </>}
  </section>;
}

export function RfmDetail({ scope, customerId }: { scope: AnalyticsReadScope; customerId: string }) {
  const { user } = useAdvancedAnalytics();
  const load = useCallback(() => user ? postSale<RfmReport>(user, "/api/analytics/advanced", { ...scope, kind: "rfm", customerId })
    : Promise.resolve(null), [customerId, scope, user]);
  const state = useWorkspaceRead(load);
  const row = state.data?.rows[0];
  return <section className="space-y-3" aria-label="RFM segment">
    <h2 className="text-lg font-semibold">RFM Segment</h2>
    {state.status === "loading" ? <AnalyticsLoading label="Loading customer segment" /> : state.status === "error"
      ? <AnalyticsErrorState error={state.error} retry={state.retry} /> : row ? <>
        <p className="flex flex-wrap items-center gap-2 text-sm text-slate-600"><Badge variant="neutral">{row.segment}</Badge>{rfmSegments[row.segment]}</p>
        <MetricGrid metrics={[
          { label: "Recency (days)", value: row.recency }, { label: "Frequency (paid orders)", value: row.orders },
          { label: "Monetary (net spend)", value: row.spendPaisa, unit: "money" },
          { label: "R score", value: row.r }, { label: "F score", value: row.f }, { label: "M score", value: row.m },
        ]} />
      </> : <p className="text-sm text-slate-600">No RFM score is available for this customer in the selected branch.</p>}
  </section>;
}

type Product = MenuEngineeringReport["rows"][number];
const menuColumns = [
  { label: "Product", cell: (row: Product) => row.name },
  { label: "Units sold", cell: (row: Product) => integerLabel.format(row.units) },
  { label: "Revenue", cell: (row: Product) => formatPaisa(row.revenuePaisa) },
  { label: "Estimated cost", cell: (row: Product) => row.units > row.unknownCostUnits ? formatPaisa(row.costPaisa) : "—" },
  { label: "Contribution margin per unit", cell: (row: Product) => row.marginPaisa == null ? "—" : formatPaisa(Math.round(row.marginPaisa)) },
  { label: "Popularity", cell: (row: Product) => `${row.popularity.toFixed(1)}%` },
  { label: "Classification", cell: (row: Product) => row.quadrant ?? "Unclassified" },
  { label: "Cost coverage", cell: (row: Product) => row.coverage == null ? "—" : `${row.coverage.toFixed(1)}%` },
];

const quadrants: { name: MenuQuadrant; description: string; tone: string }[] = [
  { name: "Puzzle", description: "Lower popularity · Higher margin", tone: "bg-sky-50 border-sky-200" },
  { name: "Star", description: "Higher popularity · Higher margin", tone: "bg-emerald-50 border-emerald-200" },
  { name: "Dog", description: "Lower popularity · Lower margin", tone: "bg-slate-50 border-slate-200" },
  { name: "Plowhorse", description: "Higher popularity · Lower margin", tone: "bg-amber-50 border-amber-200" },
];

export function MenuEngineering({ scope, range }: { scope: AnalyticsReadScope; range: AnalyticsRange }) {
  const { user } = useAdvancedAnalytics();
  const load = useCallback(() => user ? postSale<MenuEngineeringReport>(user, "/api/analytics/advanced", { ...scope, ...range, kind: "menu" })
    : Promise.resolve(null), [range, scope, user]);
  const state = useWorkspaceRead(load);
  const [busy, setBusy] = useState(false);
  const [rebuildError, setRebuildError] = useState("");
  const report = state.data;
  const table = useReportPage(report?.rows ?? []);

  async function backfill() {
    if (!user || busy || !report?.missingDays.length) return;
    setBusy(true);
    setRebuildError("");
    try {
      for (const from of report.missingDays) await postSale(user, "/api/analytics/advanced", { ...scope, from, kind: "rebuildMenuDay" });
    } catch (error) {
      setRebuildError(error instanceof Error ? error.message : "Unable to rebuild product history.");
    } finally {
      setBusy(false);
      state.retry();
    }
  }

  return <section className="space-y-4" aria-label="Menu Engineering">
    <header>
      <h2 className="text-lg font-semibold">Menu Engineering</h2>
      <p className="text-sm text-slate-600">Popularity is the share of sold units. Contribution margin uses recorded net selling prices and estimated costs per unit.</p>
    </header>
    {state.status === "loading" ? <AnalyticsLoading label="Loading menu engineering" /> : state.status === "error"
      ? <AnalyticsErrorState error={state.error} retry={state.retry} /> : report && <>
        {report.missingDays.length > 0 && <div className="space-y-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          <p>{report.missingDays.length} sales days need product history rebuilt from paid bills before results can be classified.</p>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => void backfill()}>{busy ? "Rebuilding…" : "Rebuild product history"}</Button>
        </div>}
        {rebuildError && <p role="alert" className="text-sm text-red-700">{rebuildError}</p>}
        {report.thresholds ? <p className="text-sm text-slate-600">
          Median thresholds are {integerLabel.format(report.thresholds.units)} units and {formatPaisa(Math.round(report.thresholds.marginPaisa))} margin per unit.
        </p> : !report.missingDays.length && <p className="text-sm text-slate-600">Classification requires at least two products with complete cost coverage.</p>}
        <div className="grid grid-cols-2 gap-2" aria-label="Menu engineering quadrants">
          {quadrants.map(({ name, description, tone }) => {
            const items = report.rows.filter(({ quadrant }) => quadrant === name);
            return <article key={name} className={`min-w-0 rounded-lg border p-3 ${tone}`}>
              <h3 className="font-semibold">{name} <span className="text-sm font-normal text-slate-600">· {items.length}</span></h3>
              <p className="text-xs text-slate-600">{description}</p>
              {!!items.length && <p className="mt-2 break-words text-sm">{items.slice(0, 3).map((item) => item.name).join(", ")}{items.length > 3 && ` +${items.length - 3}`}</p>}
              <p className="mt-2 text-xs text-slate-700">{menuRecommendations[name]}</p>
            </article>;
          })}
        </div>
        <OperationsList {...table} status="ready" retry={state.retry} title="Menu engineering products" columns={menuColumns}
          emptyTitle="No product aggregates for these dates" emptyDescription="Paid sales populate the product table for the selected dates and branch." />
      </>}
  </section>;
}
