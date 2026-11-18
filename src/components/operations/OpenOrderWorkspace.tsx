"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { PosWorkspace } from "@/components/operations/PosWorkspace";
import { ApplicationState } from "@/components/ui/ApplicationState";
import { buttonStyles } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PanelSkeleton } from "@/components/ui/PanelSkeleton";
import { hasPermission } from "@/config/roles";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { readSale, salesReadError } from "@/services/sales";
import { readTable } from "@/services/tableOperations";
import type { Order } from "@/types/sales";

export function OpenOrderWorkspace({ tableId, orderId }: { tableId?: string; orderId?: string }) {
  const workspace = useCafeWorkspace();
  const { role, user } = useAuth();
  const router = useRouter();
  const cafe = workspace?.activeCafe;
  const branch = workspace?.activeBranch;
  const cafeId = cafe?.id;
  const branchId = branch?.id;
  const destination = tableId ? "/tables" : "/takeaway";
  const [savedId, setSavedId] = useState<string | null>(null);
  const read = useCallback(async () => {
    if (!cafeId || !branchId) return null;
    const table = tableId ? await readTable(cafeId, branchId, tableId) : null;
    if (tableId && (!table || (table.status !== "available" && table.status !== "occupied")
      || (table.status === "occupied") !== Boolean(table.activeOrderId))) return null;
    const activeId = table?.activeOrderId ?? orderId;
    if (!activeId) return { table, order: null };
    const order = await readSale<Order>("orders", cafeId, activeId);
    if (!order || order.branchId !== branchId || order.status !== "open" || order.paymentStatus !== "unpaid"
      || (order.tableId ?? null) !== (tableId ?? null) || order.orderType !== (tableId ? "dine_in" : "takeaway")) return null;
    return { table, order };
  }, [branchId, cafeId, orderId, tableId]);
  const record = useWorkspaceRead(read);
  const back = <Link className={buttonStyles({ variant: "outline" })} href={destination}>
    {tableId ? "Back to Tables" : "Back to Takeaway"}
  </Link>;

  if (!user || !cafe || !branch || !hasPermission(role, "orders:create")) {
    return <EmptyState title="No active branch available" description="Select an active branch or ask a manager to check your assignment." action={back} />;
  }
  if (record.status === "loading") return <PanelSkeleton label="Loading the order" />;
  if (record.status === "error") return <ApplicationState kind="error" title="Unable to load the order"
    description={salesReadError(record.error, "Reload the order or select it from your current branch.")}
    onRetry={record.retry}>{back}</ApplicationState>;
  if (!record.data) return <EmptyState title={tableId ? "Table unavailable" : "Takeaway order closed"}
    description={tableId ? "Select an available or occupied table from your current branch." : "Open a saved takeaway from your current branch."} action={back} />;
  const { table, order } = record.data;
  return <>
    {order && savedId === order.id && <p role="status" className="rounded-md bg-emerald-50 px-4 py-2 text-sm text-emerald-800">Order saved.</p>}
    <PosWorkspace key={`${cafe.id}/${branch.id}/${tableId ?? "takeaway"}/${order?.id ?? "new"}/${order?.revision ?? 0}/${user.uid}`}
      cafeId={cafe.id} cafeName={cafe.name} branchId={branch.id} branchName={branch.name} user={user}
      canCreateCustomer={hasPermission(role, "customers:create")} canCancelOrder={hasPermission(role, "orders:cancel")}
      orderType={table ? "dine_in" : "takeaway"} table={table ?? undefined} order={order}
      onReload={tableId || orderId ? record.retry : undefined}
      onSave={(id) => {
        setSavedId(id);
        if (!table && !orderId) router.replace(`/takeaway/${id}`);
        else record.retry();
      }} />
  </>;
}
