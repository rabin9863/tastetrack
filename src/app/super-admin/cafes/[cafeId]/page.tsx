"use client";

import Link from "next/link";
import { useCallback } from "react";
import { useParams } from "next/navigation";
import { Activity, Building2, FileInput } from "lucide-react";
import { CafeActions } from "@/components/platform/ManagementActions";
import { ApplicationState } from "@/components/ui/ApplicationState";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PanelSkeleton } from "@/components/ui/PanelSkeleton";
import { StatusBadge, SubscriptionDate } from "@/components/ui/SubscriptionDetails";
import { getPlan } from "@/config/plans";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { formatDate, readBranches, readCafe, readSubscription, readUsage } from "@/services/cafeService";
import { readOwner } from "@/services/platformService";

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="mb-4 text-base font-semibold text-slate-950">{title}</h2>
      {children}
    </section>
  );
}

function Details({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="space-y-3 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[7rem_1fr] gap-3">
          <dt className="text-slate-600">{label}</dt><dd className="min-w-0 break-words font-medium">{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function CafeDetailPage() {
  const { cafeId } = useParams<{ cafeId: string }>();
  const read = useCallback(async () => {
    const cafe = await readCafe(cafeId);
    if (!cafe) return null;
    const [owner, branches, subscription, usage] = await Promise.all([
      cafe.ownerUserId ? readOwner(cafe.ownerUserId) : null,
      readBranches(cafeId), readSubscription(cafeId), readUsage(cafeId),
    ]);
    return { cafe, owner, branches, subscription, usage };
  }, [cafeId]);
  const { data, status, retry } = useWorkspaceRead(read);

  if (status === "loading") return <PanelSkeleton label="Loading cafe details" />;
  if (!data) return <ApplicationState title={status === "error" ? "Unable to load cafe" : "Cafe not found"}
    description="Verify the cafe record or return to the cafe directory." onRetry={retry}>
    <Link href="/super-admin/cafes" className="rounded-md px-3 py-2 text-sm font-semibold text-red-700">Cafe directory</Link>
  </ApplicationState>;
  const { cafe, owner, branches, subscription, usage } = data;
  const location = [cafe.address, cafe.municipality, cafe.district, cafe.province].filter(Boolean).join(", ");

  return (
    <>
      <Link href="/super-admin/cafes" className="text-sm font-semibold text-red-700 hover:underline">← All cafes</Link>
      <PageHeader title={cafe.name} description={location || "Cafe workspace"}
        actions={<CafeActions cafe={cafe} onSuccess={retry} />} />
      <div className="grid gap-4 lg:grid-cols-2">
        <DetailSection title="Overview">
          <Details rows={[["Status", <StatusBadge key="status" status={cafe.status} />], ["Created", formatDate(cafe.createdAt)],
            ["Business type", cafe.businessType], ["Cafe phone", cafe.phone], ["Cafe email", cafe.email]]} />
        </DetailSection>
        <DetailSection title="Owner">
          <Details rows={[["Name", owner?.displayName], ["Email", owner?.email], ["Phone", owner?.phoneNumber]]} />
        </DetailSection>
        <DetailSection title="Branches">
          {branches.length ? <ul className="divide-y divide-slate-100">
            {branches.map((branch) => (
              <li key={branch.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span className="font-medium">{branch.name}{branch.isPrimary && <span className="ml-2 text-xs text-slate-500">Primary</span>}</span>
                <span className="capitalize text-slate-600">{branch.status}</span>
              </li>
            ))}
          </ul> : <EmptyState icon={Building2} className="min-h-32 py-5" title="No branches" description="Branches will appear here when added to this cafe." />}
        </DetailSection>
        <DetailSection title="Subscription">
          {subscription ? <Details rows={[
            ["Plan", getPlan(subscription.planId)?.name],
            ["Status", <StatusBadge key="status" status={subscription.status} />],
            ["Start date", formatDate(subscription.startDate)],
            ["Trial or renewal", <SubscriptionDate key="date" subscription={subscription} />],
          ]} /> : <p className="text-sm text-slate-600">This cafe has no subscription record.</p>}
        </DetailSection>
        <DetailSection title="Usage">
          <Details rows={[["Active branches", String(usage.branches)], ["Staff seats", String(usage.staff)]]} />
        </DetailSection>
        <DetailSection title="Imports">
          <EmptyState icon={FileInput} className="min-h-32 py-5" title="No imports" description="Import history will appear when data imports are available." />
        </DetailSection>
      </div>
      <DetailSection title="Activity">
        <div className="flex items-center gap-3 text-sm text-slate-600"><Activity className="size-4 text-red-700" aria-hidden="true" /> Activity history will appear when audit logging is available.</div>
      </DetailSection>
    </>
  );
}
