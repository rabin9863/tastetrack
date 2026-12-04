"use client";

import type { ReactNode } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
import { ApplicationState } from "@/components/ui/ApplicationState";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PanelSkeleton } from "@/components/ui/PanelSkeleton";
import type { MenuItemStatus } from "@/types/coreDomain";
import { statusLabels } from "./Fields";

interface Pagination {
  page: number;
  previous?: () => void;
  next?: () => void;
}

export function PageControls({ page, previous, next }: Pagination) {
  if (!previous && !next) return null;
  return (
    <nav aria-label="Record pages" className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white px-4 py-3">
      <span className="text-sm text-slate-600">Page {page}</span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={previous} disabled={!previous}><ChevronLeft className="size-4" /> Previous</Button>
        <Button variant="outline" size="sm" onClick={next} disabled={!next}>Next <ChevronRight className="size-4" /></Button>
      </div>
    </nav>
  );
}

export function OperationsList<T extends { id: string }>({
  title, status, rows, columns, page, next, previous, retry, emptyTitle, emptyDescription, emptyAction,
}: Pagination & {
  title: string;
  status: "loading" | "ready" | "error";
  rows: readonly T[];
  columns: readonly { label: string; cell: (row: T) => ReactNode }[];
  retry: () => void;
  emptyTitle: string;
  emptyDescription: string;
  emptyAction?: ReactNode;
}) {
  if (status === "loading") return <PanelSkeleton label={`Loading ${title.toLowerCase()}`} />;
  if (status === "error") return <ApplicationState kind="error" title={`Unable to load ${title.toLowerCase()}`}
    description="Check your connection or workspace access, then retry." onRetry={retry} />;

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {!rows.length ? <EmptyState className="border-0" title={emptyTitle} description={emptyDescription} action={emptyAction} /> : (
        <div className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-red-500"
          tabIndex={0} role="region" aria-label={`${title} table`}>
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>{columns.map(({ label }) => <th key={label} scope="col" className="px-4 py-3.5">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row.id} className="transition-colors hover:bg-slate-50/70">
                  {columns.map(({ label, cell }, index) => index === 0
                    ? <th scope="row" key={label} className="px-4 py-3.5 font-semibold text-slate-950">{cell(row)}</th>
                    : <td key={label} className="px-4 py-3.5 text-slate-700">{cell(row)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <PageControls page={page} previous={previous} next={next} />
    </section>
  );
}

export function RecordBadge({ status }: { status: MenuItemStatus | "merged" }) {
  return <Badge variant={status === "active" ? "success" : status === "out_of_stock" ? "warning" : "neutral"}>{status === "merged" ? "Merged" : statusLabels[status]}</Badge>;
}

export function OperationNotice({ message }: { message: string }) {
  if (!message) return null;
  return <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
    <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />{message}
  </p>;
}

const npr = new Intl.NumberFormat("en-NP", { maximumFractionDigits: 2 });
export function formatNpr(amount?: number | null) {
  return amount == null ? "—" : `NPR ${npr.format(amount)}`;
}

export function searchPage<T>(rows: readonly T[], search: string, values: (row: T) => readonly (string | null | undefined)[]) {
  const term = search.trim().toLowerCase();
  return term ? rows.filter((row) => values(row).some((value) => value?.toLowerCase().includes(term))) : rows;
}
