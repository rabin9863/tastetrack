"use client";

import Link from "next/link";
import { ArrowUpRight, BarChart3, CircleAlert, Coffee, ReceiptText, ShoppingBag, Users, WalletCards } from "lucide-react";
import { ChartCard } from "@/components/analytics/ChartCard";
import { StatCard } from "@/components/analytics/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/SubscriptionDetails";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { ownerRevenueTrend } from "@/data/mock/dashboard";

const adminLinks = [
  { title: "Staff", href: "/staff", icon: Users },
  { title: "Menu", href: "/menu", icon: Coffee },
  { title: "Customers", href: "/customers", icon: ShoppingBag },
  { title: "Inventory", href: "/inventory", icon: Coffee },
  { title: "Reports", href: "/reports", icon: BarChart3 },
  { title: "Sales analytics", href: "/analytics/sales", icon: BarChart3 },
];

export default function DashboardPage() {
  const { role, profile } = useAuth();
  const workspace = useCafeWorkspace();
  if (!workspace) return null;
  const { activeCafe, activeBranch, plan, subscription, hasEntitlements } = workspace;
  const owner = role === "cafe_owner";

  return (
    <>
      <section className="relative overflow-hidden rounded-2xl bg-slate-950 px-6 py-8 text-white sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-24 size-80 rounded-full bg-red-800/25 blur-3xl" />
        <p className="relative text-sm font-medium text-red-300">{activeCafe.name}{activeBranch && ` · ${activeBranch.name}`}</p>
        <h1 className="relative mt-2 text-4xl font-semibold tracking-tight">{owner ? "Business overview" : "Cafe operations"}</h1>
        <p className="relative mt-3 text-sm text-slate-300">Welcome, {profile?.displayName || "TasteTrack user"}.</p>
      </section>
      {activeCafe.status === "pending" && <p className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-900">This cafe is pending review by the platform team.</p>}
      {owner ? (
        <>
          <section aria-labelledby="performance-title" className="space-y-3">
            <h2 id="performance-title" className="text-lg font-semibold">Today&apos;s performance</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Net sales" value="—" icon={WalletCards} />
              <StatCard label="Orders" value="—" icon={ShoppingBag} />
              <StatCard label="Customer visits" value="—" icon={Users} />
              <StatCard label="Bills" value="—" icon={ReceiptText} />
            </div>
          </section>
          <section className="grid gap-4 xl:grid-cols-[1.7fr_1fr]">
            {hasEntitlements ? <ChartCard title="Analytics snapshot" description="Sample sales trend. Cafe transaction data will appear when available." data={ownerRevenueTrend} valuePrefix="NPR " />
              : <EmptyState icon={BarChart3} title="Analytics access is paused" description="An active subscription or trial is required to open analytics." />}
            <div className="grid gap-4">
              <EmptyState icon={BarChart3} className="min-h-36 py-5" title="Business insights" description="Insights will appear as transaction and customer activity is recorded." />
              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="flex items-center gap-2 font-semibold"><CircleAlert className="size-4 text-red-700" aria-hidden="true" /> Operational attention</h2>
                <p className="mt-2 text-sm text-slate-600">{activeBranch ? "Orders and bills will appear here as activity is recorded." : "A primary branch is needed for branch operations."}</p>
              </section>
            </div>
          </section>
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
            <div><h2 className="font-semibold">Current subscription</h2><p className="mt-1 text-sm text-slate-600">{plan ? `${plan.name} plan` : "No plan assigned"}</p></div>
            <div className="flex items-center gap-4"><StatusBadge status={subscription?.status} /><Link href="/subscription" className="text-sm font-semibold text-red-700">View subscription <ArrowUpRight className="inline size-4" /></Link></div>
          </section>
        </>
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {adminLinks.map(({ title, href, icon: Icon }) => (
              <Link key={href} href={href} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 font-semibold hover:border-red-300">
                <Icon className="size-5 text-red-700" aria-hidden="true" />{title}<ArrowUpRight className="ml-auto size-4 text-slate-500" aria-hidden="true" />
              </Link>
            ))}
          </section>
          <EmptyState icon={ShoppingBag} title="No orders yet" description="Daily operations will appear once orders are recorded for this branch." />
        </>
      )}
    </>
  );
}
