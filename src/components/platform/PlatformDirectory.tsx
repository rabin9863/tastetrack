"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Building2, CreditCard } from "lucide-react";
import { CafeActions, SubscriptionActions } from "./ManagementActions";
import { ApplicationState } from "@/components/ui/ApplicationState";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PanelSkeleton } from "@/components/ui/PanelSkeleton";
import { StatusBadge, SubscriptionDate } from "@/components/ui/SubscriptionDetails";
import { getPlan } from "@/config/plans";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { formatDate } from "@/services/cafeService";
import { readDirectoryPage, type DirectoryMode } from "@/services/platformService";

type Cursor = Parameters<typeof readDirectoryPage>[1];
const statuses = {
  cafes: ["pending", "active", "suspended", "rejected"],
  subscriptions: ["trial", "active", "past_due", "suspended", "cancelled"],
} as const;

export function PlatformDirectory({ mode }: { mode: DirectoryMode }) {
  const [cursors, setCursors] = useState<Cursor[]>([null]);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const page = cursors.length;
  const cursor = cursors[page - 1];
  const read = useCallback(() => readDirectoryPage(mode, cursor, filter, search), [mode, cursor, filter, search]);
  const { status, data, retry } = useWorkspaceRead(read);
  const isCafe = mode === "cafes";
  const title = isCafe ? "Cafes" : "Subscriptions";
  const headings = isCafe ? ["Cafe", "Owner", "Status", "Plan", "Created", "Actions"]
    : ["Cafe", "Plan", "Status", "Start date", "Renewal or trial", "Actions"];

  return (
    <>
      <PageHeader title={title} description={isCafe ? "Review onboarded cafes and control workspace access." : "Manage plans, trial access, and subscription status."} />
      <form className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4" onSubmit={(event) => {
        event.preventDefault(); setCursors([null]); setSearch(draft.trim());
      }}>
        <label className="grid min-w-0 flex-1 basis-40 gap-1 text-sm font-medium">{isCafe ? "Cafe name starts with" : "Cafe ID"}
          <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={128} placeholder={isCafe ? "Match capitalization" : undefined}
            className="min-w-0 rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label className="grid gap-1 text-sm font-medium">{isCafe ? "Cafe status" : "Subscription status"}
          <select aria-label={isCafe ? "Cafe status" : "Subscription status"} value={filter} className="rounded-lg border border-slate-300 bg-white px-3 py-2" onChange={(event) => {
            setFilter(event.target.value); setCursors([null]);
          }}>
            <option value="">All statuses</option>
            {statuses[mode].map((status) => <option key={status} className="capitalize" value={status}>
              {status[0].toUpperCase() + status.slice(1).replace("_", " ")}
            </option>)}
          </select>
        </label>
        <Button type="submit">Search</Button>
      </form>
      {status === "loading" && <PanelSkeleton label={`Loading ${mode}`} />}
      {status === "error" && <ApplicationState title={`Unable to load ${mode}`} description="Check your connection or review platform permissions." onRetry={retry} />}
      {data && !data.rows.length && <EmptyState icon={isCafe ? Building2 : CreditCard}
        title={search || filter ? "No matching records" : isCafe ? "No cafes yet" : "No subscriptions yet"}
        description={search || filter ? "Try a different search or status." : "New cafe workspaces appear after owner onboarding."} />}
      {data && data.rows.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>{headings.map((heading) => <th key={heading} scope="col" className="whitespace-nowrap px-4 py-4">{heading}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.rows.map(({ id, cafe, subscription, owner }) => (
                  <tr key={id} className="transition-colors hover:bg-slate-50/70">
                    <th scope="row" className="px-4 py-4 font-semibold">
                      {cafe?.name ?? "Cafe unavailable"}
                      {isCafe && cafe?.district && <span className="mt-1 block text-xs font-normal text-slate-600">{cafe.district}</span>}
                    </th>
                    {isCafe ? (
                      <>
                        <td className="px-4 py-4">{owner?.displayName ?? "—"}{owner?.email && <span className="block text-xs text-slate-600">{owner.email}</span>}</td>
                        <td className="px-4 py-4"><StatusBadge status={cafe?.status} /></td>
                        <td className="px-4 py-4">{getPlan(subscription?.planId)?.name ?? "—"}</td>
                        <td className="whitespace-nowrap px-4 py-4">{formatDate(cafe?.createdAt)}</td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-4">{getPlan(subscription?.planId)?.name ?? "—"}</td>
                        <td className="px-4 py-4"><StatusBadge status={subscription?.status} /></td>
                        <td className="whitespace-nowrap px-4 py-4">{formatDate(subscription?.startDate)}</td>
                        <td className="whitespace-nowrap px-4 py-4">{subscription && <SubscriptionDate subscription={subscription} />}</td>
                      </>
                    )}
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        {isCafe && cafe && (
                          <>
                            <Link className="rounded-md px-2 py-2 font-semibold text-red-700 hover:bg-red-50" href={`/super-admin/cafes/${encodeURIComponent(cafe.id)}`}>View</Link>
                            <CafeActions cafe={cafe} onSuccess={retry} />
                          </>
                        )}
                        {!isCafe && subscription && <SubscriptionActions subscription={subscription} cafeName={cafe?.name ?? "this cafe"} onSuccess={retry} />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {data && (page > 1 || data.next) && (
        <nav className="flex items-center justify-between" aria-label="Directory pages">
          <span className="text-sm font-medium text-slate-600">Page {page}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setCursors(cursors.slice(0, -1))} disabled={page === 1}>Previous</Button>
            <Button size="sm" variant="outline" onClick={() => setCursors([...cursors, data.next])} disabled={!data.next}>Next</Button>
          </div>
        </nav>
      )}
    </>
  );
}
