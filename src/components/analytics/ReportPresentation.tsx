"use client";

import { CircleAlert, LockKeyhole, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PanelSkeleton } from "@/components/ui/PanelSkeleton";
import { SaleSubmissionError } from "@/services/sales";
import { comparisonText, formatPaisa, integerLabel } from "@/utils/analyticsView";

export function AnalyticsErrorState({ error, retry }: { error: unknown; retry: () => void }) {
  const code = error && typeof error === "object" && "code" in error ? error.code : null;
  const detail = error instanceof SaleSubmissionError ? error.message
    : code === "permission-denied" || code === "unauthenticated" ? "Check your cafe access and subscription."
      : code === "failed-precondition" ? "The analytics index may be missing or still building. Retry once it is ready."
        : "Check your connection and try again.";
  return <section role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-red-100 bg-white p-5">
    <CircleAlert className="size-5 shrink-0 text-red-700" aria-hidden="true" />
    <div className="min-w-0 flex-1"><h2 className="font-semibold">Analytics unavailable</h2><p className="text-sm text-slate-600">{detail}</p></div>
    <Button variant="outline" onClick={retry}>Retry</Button>
  </section>;
}

export function NoAnalyticsBranch() {
  return <EmptyState icon={TrendingUp} title="No analytics branch selected" description="Choose a branch in your workspace to view its results." />;
}

export function AnalyticsLocked() {
  return <EmptyState icon={LockKeyhole} title="Analytics access is paused" description="An active subscription with sales analytics is required." />;
}

export function NoSales({ description = "Completed sales will appear here for the selected dates and branch." }: { description?: string }) {
  return <EmptyState icon={TrendingUp} title="No completed sales for this period." description={description} className="min-h-48 py-8" />;
}

export function AnalyticsLoading({ cards = 0, label = "Loading analytics" }: { cards?: number; label?: string }) {
  return <div className="space-y-4">
    {cards > 0 && <div aria-hidden="true" className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {Array.from({ length: cards }, (_, index) => <div key={index} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 motion-safe:animate-pulse">
        <div className="h-3 w-20 rounded bg-slate-200" /><div className="h-6 w-28 max-w-full rounded bg-slate-100" />
      </div>)}
    </div>}
    <PanelSkeleton label={label} />
  </div>;
}

const decimalLabel = new Intl.NumberFormat("en-NP", { maximumFractionDigits: 2 });

type Metric = { label: string; value: number | null; unit?: "money" | "percent" | "decimal"; prior?: number | null; help?: ReactNode };

export function MetricGrid({ metrics, comparison }: { metrics: Metric[]; comparison?: string }) {
  return <dl className="grid grid-cols-2 gap-3 lg:grid-cols-3">
    {metrics.map(({ label, value, unit, prior, help }) => {
      const formatted = value == null ? "Unavailable" : unit === "money" ? formatPaisa(value)
        : unit === "percent" ? `${value.toFixed(1)}%` : unit === "decimal" ? decimalLabel.format(value) : integerLabel.format(value);
      const change = prior !== undefined && value !== null ? comparisonText(value, prior) : null;
      const tone = change?.startsWith("+") ? "bg-emerald-50 text-emerald-900" : change?.startsWith("-") ? "bg-red-50 text-red-900" : "bg-slate-100 text-slate-600";
      return <div key={label} className="min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
        <dt className="text-sm font-medium text-slate-600">{label}</dt>
        <dd className="mt-1 break-words text-xl font-semibold tracking-tight tabular-nums text-slate-950 sm:text-2xl">{formatted}</dd>
        {change && <dd className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
          <span className={`rounded px-1.5 py-0.5 font-medium ${tone}`}>{change}</span>
          {comparison && <span>{comparison}</span>}
        </dd>}
        {help && <dd className="mt-1 text-xs text-slate-600">{help}</dd>}
      </div>;
    })}
  </dl>;
}
