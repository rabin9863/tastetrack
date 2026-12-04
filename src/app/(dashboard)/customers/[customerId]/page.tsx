"use client";

import { orderBy, where } from "firebase/firestore";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { RfmDetail } from "@/components/analytics/AdvancedReports";
import { OperationsList, RecordBadge, formatNpr } from "@/components/operations/OperationsList";
import { ApplicationState } from "@/components/ui/ApplicationState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PanelSkeleton } from "@/components/ui/PanelSkeleton";
import { BILLS_COLLECTION } from "@/constants/firestore";
import { useAdvancedAnalytics } from "@/hooks/useAdvancedAnalytics";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { formatDate } from "@/services/cafeService";
import { listCoreRecords } from "@/services/coreFirestore";
import { getCustomer } from "@/services/customerService";
import { formatSalesDate } from "@/services/sales";
import type { Bill } from "@/types/sales";

export default function CustomerDetailPage() {
  const { customerId } = useParams<{ customerId: string }>();
  const workspace = useCafeWorkspace();
  const cafeId = workspace?.activeCafe.id ?? "";
  const search = useSearchParams();
  const branch = workspace?.branches.find(({ id }) => id === search.get("branch")) ?? workspace?.activeBranch;
  const branchId = branch?.id;
  const scope = useMemo(() => ({ cafeId, branchId }), [branchId, cafeId]);
  const { rfm } = useAdvancedAnalytics();
  const read = useCallback(() => getCustomer(cafeId, customerId), [cafeId, customerId]);
  const state = useWorkspaceRead(read);
  const customer = state.data;
  const readRecent = useCallback(() => {
    if (!branchId || !customer || customer.status === "merged") return Promise.resolve([]);
    const ids = [...new Set([customer.id, ...(customer.mergedCustomerIds ?? [])])];
    return listCoreRecords<Bill>(BILLS_COLLECTION, cafeId, null, [
      where("branchId", "==", branchId), where("customerId", "in", ids), orderBy("issuedAt", "desc"),
    ], 10).then(({ rows }) => rows);
  }, [branchId, cafeId, customer]);
  const recent = useWorkspaceRead(readRecent);

  if (state.status === "loading") return <PanelSkeleton label="Loading customer profile" />;
  if (state.status === "error") return <ApplicationState kind="error" title="Unable to load customer" description="Check your connection and cafe access." onRetry={state.retry} />;
  if (!customer) return <ApplicationState kind="error" title="Customer not found" description="Check the customer link and selected cafe." />;
  const back = <Link className="text-sm font-semibold text-red-700 underline" href="/customers">All customers</Link>;
  if (customer.status === "merged") return <>
    <PageHeader title={customer.name} description="Merged customer profile" actions={back} />
    <p className="text-sm text-slate-700">This record was merged on {formatDate(customer.mergedAt)}.</p>
    {customer.mergedIntoCustomerId && <Link className="text-sm font-semibold text-red-700 underline" href={`/customers/${customer.mergedIntoCustomerId}`}>View canonical customer</Link>}
  </>;

  const products = new Map<string, { name: string; quantity: number }>();
  for (const bill of recent.data ?? []) for (const item of bill.items) {
    const product = products.get(item.menuItemId) ?? { name: item.name, quantity: 0 };
    product.quantity += item.quantity;
    products.set(item.menuItemId, product);
  }
  const favorites = [...products].sort(([, a], [, b]) => b.quantity - a.quantity || a.name.localeCompare(b.name)).slice(0, 5);

  return <>
    <PageHeader title={customer.name} description="Customer profile and paid visit history" actions={back} />
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5" aria-label="Customer details">
      <div className="flex flex-wrap items-center gap-3 text-sm"><RecordBadge status={customer.status} />
        <span>{customer.phoneNumber || "No mobile number"}</span>{customer.email && <span>{customer.email}</span>}</div>
      {customer.notes && <p className="whitespace-pre-wrap break-words text-sm text-slate-700">{customer.notes}</p>}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          ["First visit", formatDate(customer.firstVisitAt)], ["Last visit", formatDate(customer.lastVisitAt)],
          ["Visits", customer.totalVisits ?? 0], ["Orders", customer.totalOrders ?? 0],
          ["Total spent", formatNpr(customer.totalSpentNpr ?? 0)], ["Average bill", formatNpr(customer.averageOrderValueNpr ?? 0)],
        ].map(([label, value]) => <div key={label} className="rounded-lg bg-slate-50 p-3">
          <dt className="text-sm text-slate-600">{label}</dt><dd className="font-semibold">{value}</dd>
        </div>)}
      </dl>
    </section>
    {rfm && branchId && <RfmDetail scope={scope} customerId={customer.id} />}
    {branchId && <>
      <section className="space-y-3" aria-label="Recent Activity">
        <h2 className="text-lg font-semibold">Recent Activity</h2>
        <p className="text-sm text-slate-600">Latest paid bills in {branch?.name}, including bills linked to merged profiles.</p>
        <OperationsList rows={recent.data ?? []} status={recent.status} title="Recent customer bills" page={1} retry={recent.retry}
          columns={[
            { label: "Bill", cell: (row: Bill) => <Link className="text-red-700 underline" href={`/bills/${row.id}`}>{row.billNumber}</Link> },
            { label: "Paid at", cell: (row: Bill) => formatSalesDate(row.issuedAt) },
            { label: "Total", cell: (row: Bill) => formatNpr(row.totalNpr) },
          ]} emptyTitle="No paid bills in this branch" emptyDescription="The customer’s bills will appear here after checkout." />
      </section>
      <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-5" aria-label="Favorite Products">
        <h2 className="text-lg font-semibold">Favorite Products</h2>
        <p className="text-sm text-slate-600">Based on item quantities in the latest ten bills for this branch.</p>
        {favorites.length > 0 ? <ul className="space-y-1 text-sm">{favorites.map(([id, { name, quantity }]) => <li key={id}>{name} · {quantity}</li>)}</ul>
          : recent.status === "ready" && <p className="text-sm text-slate-600">No product activity to show.</p>}
      </section>
    </>}
  </>;
}
