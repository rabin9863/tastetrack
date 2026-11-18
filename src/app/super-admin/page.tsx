"use client";

import Link from "next/link";
import { Building2, CircleAlert, Clock3, CreditCard, Store } from "lucide-react";
import { StatCard } from "@/components/analytics/StatCard";
import { ApplicationState } from "@/components/ui/ApplicationState";
import { buttonStyles } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PanelSkeleton } from "@/components/ui/PanelSkeleton";
import { StatusBadge } from "@/components/ui/SubscriptionDetails";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { formatDate } from "@/services/cafeService";
import { readPlatformOverview } from "@/services/platformService";

export default function SuperAdminDashboardPage() {
  const { data, status, retry } = useWorkspaceRead(readPlatformOverview);
  const totalPlans = data?.distribution.reduce((sum, entry) => sum + entry.count, 0) ?? 0;
  return (
    <>
      <section className="flex flex-col gap-5 rounded-2xl bg-slate-950 px-6 py-8 text-white sm:flex-row sm:items-end sm:justify-between sm:p-8">
        <div>
          <p className="text-sm font-medium text-red-300">Platform administration</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">Platform overview</h1>
          <p className="mt-3 text-sm leading-6 text-slate-300">Review onboarding, subscription access, and cafes that need attention.</p>
        </div>
        <Link href="/super-admin/cafes" className={buttonStyles({ className: "shrink-0 self-start sm:self-auto" })}>Cafe directory</Link>
      </section>
      {status === "loading" && <PanelSkeleton label="Loading platform overview" />}
      {status === "error" && <ApplicationState title="Unable to load platform overview" description="Check your connection or platform access." onRetry={retry} />}
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={Building2} label="Registered cafes" value={String(data.registered)} />
            <StatCard icon={CreditCard} label="Active subscriptions" value={String(data.active)} />
            <StatCard icon={Store} label="Trial cafes" value={String(data.trials)} />
            <StatCard icon={Clock3} label="Pending cafes" value={String(data.pending)} />
          </div>
          <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="text-lg font-semibold">Cafe activity</h2>
              <h3 className="mt-2 text-sm text-slate-600">Recent onboarding</h3>
              {data.recent.length ? <ul className="mt-4 divide-y divide-slate-100">
                {data.recent.map((cafe) => (
                  <li className="flex items-center justify-between gap-3 py-3 text-sm" key={cafe.id}>
                    <Link className="font-semibold hover:text-red-700" href={`/super-admin/cafes/${encodeURIComponent(cafe.id)}`}>{cafe.name}</Link>
                    <span className="ml-auto whitespace-nowrap text-slate-600">{formatDate(cafe.createdAt)}</span>
                    <StatusBadge status={cafe.status} />
                  </li>
                ))}
              </ul> : <EmptyState className="mt-4 min-h-40" title="No onboarding activity" description="The latest cafes will appear here as owners complete setup." />}
            </section>
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="text-lg font-semibold">Plan distribution</h2>
              <ul className="mt-5 space-y-4">
                {data.distribution.map(({ plan, count }) => (
                  <li key={plan.id}>
                    <div className="flex justify-between text-sm"><span>{plan.name}</span><span className="font-semibold">{count}</span></div>
                    <div className="mt-2 h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-red-600" style={{ width: `${totalPlans ? count / totalPlans * 100 : 0}%` }} /></div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
          <section className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <CircleAlert className="mt-1 size-5 shrink-0 text-red-700" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-semibold">System attention</h2>
              <p className="mt-2 text-sm text-slate-600">
                {data.pending} {data.pending === 1 ? "cafe awaits" : "cafes await"} review. {data.suspended} {data.suspended === 1 ? "cafe is" : "cafes are"} suspended.
              </p>
            </div>
          </section>
        </>
      )}
    </>
  );
}
