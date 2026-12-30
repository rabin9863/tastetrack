"use client";

import { useCallback } from "react";
import { Building2, Check, CreditCard, LockKeyhole, Users } from "lucide-react";
import { StatCard } from "@/components/analytics/StatCard";
import { ApplicationState } from "@/components/ui/ApplicationState";
import { EmptyState } from "@/components/ui/EmptyState";
import { PanelSkeleton } from "@/components/ui/PanelSkeleton";
import { StatusBadge, SubscriptionDate } from "@/components/ui/SubscriptionDetails";
import { featureGroups, formatAnalyticsHistoryLimit, formatPlanPrice, getPlanLimit, hasPlanFeature, type PlanFeature } from "@/config/plans";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { readUsage } from "@/services/cafeService";

function formatUsage(used: number, limit: number | null) {
  return limit === null ? `${used} / Custom` : `${used} / ${limit}`;
}

function SubscriptionUsage({ cafeId, branchLimit, staffLimit }: {
  cafeId: string; branchLimit: number | null; staffLimit: number | null;
}) {
  const read = useCallback(() => readUsage(cafeId), [cafeId]);
  const { data, status, retry } = useWorkspaceRead(read);
  if (status === "loading") return <PanelSkeleton label="Loading plan usage" />;
  if (!data) return <ApplicationState title="Unable to load plan usage" description="Retry to refresh branch and staff counts." onRetry={retry} />;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <StatCard icon={Building2} label="Branches used / plan allowance" value={formatUsage(data.branches, branchLimit)} helper="Active branches" />
      <StatCard icon={Users} label="Staff used / plan allowance" value={formatUsage(data.staff, staffLimit)} helper="Active memberships and reserved invitations" />
      <StatCard icon={Users} label="Active employees / plan allowance" value={formatUsage(data.activeEmployees, staffLimit)} helper="Active employment records" />
    </div>
  );
}

export default function SubscriptionPage() {
  const workspace = useCafeWorkspace();
  const plan = workspace?.plan;
  const subscription = workspace?.subscription;

  if (!workspace || !plan || !subscription) {
    return <EmptyState icon={CreditCard} title="No plan assigned" description="Contact the platform administrator to review this cafe's subscription." />;
  }

  const isTrial = subscription.status === "trial";
  const priceNpr = subscription.priceNpr ?? plan.monthlyPriceNpr;
  const price = formatPlanPrice(priceNpr);
  return (
    <>
      <section className="rounded-2xl bg-slate-950 p-6 text-white sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="text-sm font-medium text-red-300">Subscription</p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight">{plan.name} plan</h1>
            <p className="mt-3 max-w-md text-sm leading-6 text-slate-300">{plan.description}</p>
          </div>
          <StatusBadge status={subscription.status} />
        </div>
        <dl className="mt-6 grid gap-5 border-t border-white/15 pt-5 sm:grid-cols-2">
          <div><dt className="text-xs text-slate-400">Plan price</dt><dd className="mt-1 font-semibold">{price}{priceNpr !== null ? " / month" : ""}</dd></div>
          <div><dt className="text-xs text-slate-400">Trial or renewal</dt><dd className="mt-1 font-semibold"><SubscriptionDate subscription={subscription} /></dd></div>
        </dl>
      </section>
      {isTrial && <p role="status" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-900">
        {workspace.hasEntitlements ? "Your plan is on trial. No payment has been taken." : "Your trial has ended. Contact the platform administrator to restore plan access."}
      </p>}
      <SubscriptionUsage cafeId={workspace.activeCafe.id} branchLimit={getPlanLimit(plan, "branches")} staffLimit={getPlanLimit(plan, "staff")} />
      <p className="text-sm text-slate-600">Existing branches and staff remain available after a downgrade. Activation and new capacity are limited by the current plan.</p>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-xl font-semibold tracking-tight">Plan features</h2>
        <p className="mt-2 text-sm text-slate-600">{formatAnalyticsHistoryLimit(plan.limits.analyticsHistoryMonths)}. Lifetime summaries are labeled in analytics.</p>
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          {Object.entries(featureGroups).map(([group, features]) => (
            <div key={group}>
              <h3 className="font-semibold">{group}</h3>
              <ul className="mt-3 space-y-2.5">
                {Object.entries(features).map(([key, label]) => {
                  const included = hasPlanFeature(plan, key as PlanFeature);
                  const Icon = included ? Check : LockKeyhole;
                  return <li key={key} className="flex items-center gap-2 text-sm text-slate-700">
                    <Icon className={`size-4 ${included ? "text-emerald-700" : "text-slate-400"}`} aria-hidden="true" />
                    <span>{label}</span><span className="sr-only">{included ? " included" : " locked"}</span>
                  </li>;
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
