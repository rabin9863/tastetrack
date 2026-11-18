"use client";

import Link from "next/link";
import { Plus, ShoppingBag } from "lucide-react";
import { useCallback } from "react";
import { OperationsList } from "@/components/operations/OperationsList";
import { OrderStatusBadge } from "@/components/operations/SalesHistory";
import { Button, buttonStyles } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useCorePage } from "@/hooks/useCorePage";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import type { CoreCursor } from "@/services/coreFirestore";
import { formatSalesDate } from "@/services/sales";
import { listOpenOrders } from "@/services/tableOperations";
import type { Order } from "@/types/sales";
import { formatSaleNpr } from "@/utils/saleMath";

const columns = [
  { label: "Order #", cell: (order: Order) => <Link className="text-red-800 underline-offset-4 hover:underline"
    href={`/takeaway/${order.id}`}>{order.orderNumber}</Link> },
  { label: "Customer", cell: (order: Order) => <span>{order.customerName ?? "Walk-in"}
    {order.customerPhone && <span className="block text-xs text-slate-500">{order.customerPhone}</span>}
  </span> },
  { label: "Items", cell: (order: Order) => order.itemQuantity },
  { label: "Total", cell: (order: Order) => formatSaleNpr(order.totalNpr) },
  { label: "Opened", cell: (order: Order) => formatSalesDate(order.createdAt) },
  { label: "Status", cell: (order: Order) => <OrderStatusBadge status={order.status} /> },
  { label: "Action", cell: (order: Order) => <Link className={buttonStyles({ variant: "outline", size: "sm" })}
    href={`/takeaway/${order.id}`} aria-label={`Open takeaway ${order.orderNumber}`}>Open Order</Link> },
];

function Queue({ cafeId, branchId, branchName }: { cafeId: string; branchId: string; branchName: string }) {
  const read = useCallback((cursor: CoreCursor | null) => listOpenOrders(cafeId, branchId, "takeaway", cursor), [branchId, cafeId]);
  const orders = useCorePage(`${cafeId}/${branchId}`, read);
  return <>
    <PageHeader title="Takeaway" description={branchName} actions={<>
      <Button variant="outline" onClick={() => orders.refresh()}>Refresh</Button>
      <Link href="/takeaway/new" className={buttonStyles()}><Plus className="size-4" aria-hidden="true" /> New Takeaway</Link>
    </>} />
    <section aria-label="Open takeaway orders" className="space-y-3">
      <h2 className="text-lg font-semibold text-slate-950">Open takeaway orders</h2>
      <OperationsList title="Takeaway orders" columns={columns} rows={orders.data?.rows ?? []}
        page={orders.page} next={orders.next} previous={orders.previous} retry={() => orders.refresh()}
        status={orders.status} emptyTitle="No open takeaway orders."
        emptyDescription="Saved takeaway orders appear here until checkout or cancellation." />
    </section>
  </>;
}

export function TakeawayQueue() {
  const workspace = useCafeWorkspace();
  const branch = workspace?.activeBranch;
  if (!workspace || !branch) return <>
    <PageHeader title="Takeaway" />
    <EmptyState icon={ShoppingBag} title="No active branch available" description="Select an active branch or ask a manager to check your assignment." />
  </>;
  return <Queue cafeId={workspace.activeCafe.id} branchId={branch.id} branchName={branch.name} />;
}
