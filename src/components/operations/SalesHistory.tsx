"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { BranchField, SelectField, TextField } from "@/components/operations/Fields";
import { OperationsList } from "@/components/operations/OperationsList";
import { ApplicationState } from "@/components/ui/ApplicationState";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useCorePage } from "@/hooks/useCorePage";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import type { CoreCursor } from "@/services/coreFirestore";
import { formatSalesDate, listSales, salesReadError, type SalesFilters } from "@/services/sales";
import type { Branch } from "@/types";
import { historicalOrderTypes, historicalPaymentMethods, orderStatuses, type Bill, type HistoricalPaymentMethod, type Order, type OrderStatus } from "@/types/sales";
import { formatSaleNpr } from "@/utils/saleMath";

const paymentOptions = [{ value: "", label: "All methods" }, ...Object.entries(historicalPaymentMethods).map(([value, label]) => ({ value, label }))];
const statusOptions = [{ value: "", label: "All statuses" }, ...Object.entries(orderStatuses).map(([value, label]) => ({ value, label }))];
const recordLink = "text-red-800 underline-offset-4 hover:underline";

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge variant={status === "completed" ? "success" : status === "open" ? "warning" : status === "confirmed" ? "info" : "neutral"}>{orderStatuses[status]}</Badge>;
}

const orderColumns = [
  { label: "Order #", cell: (order: Order) => <Link className={recordLink} href={`/orders/${order.id}`}>{order.orderNumber}</Link> },
  { label: "Date / time", cell: (order: Order) => formatSalesDate(order.createdAt) },
  { label: "Customer", cell: (order: Order) => order.customerName ?? "Walk-in" },
  { label: "Order type", cell: (order: Order) => historicalOrderTypes[order.orderType] },
  { label: "Table", cell: (order: Order) => order.tableName ?? "—" },
  { label: "Items", cell: (order: Order) => order.itemQuantity },
  { label: "Total", cell: (order: Order) => formatSaleNpr(order.totalNpr) },
  { label: "Payment", cell: (order: Order) => order.paymentMethod ? historicalPaymentMethods[order.paymentMethod] : "—" },
  { label: "Status", cell: (order: Order) => <OrderStatusBadge status={order.status} /> },
  { label: "Staff", cell: (order: Order) => order.staffName },
];

const billColumns = [
  { label: "Bill #", cell: (bill: Bill) => <Link className={recordLink} href={`/bills/${bill.id}`}>{bill.billNumber}</Link> },
  { label: "Issued", cell: (bill: Bill) => formatSalesDate(bill.issuedAt) },
  { label: "Customer", cell: (bill: Bill) => bill.customerName ?? "Walk-in" },
  { label: "Order #", cell: (bill: Bill) => <Link className={recordLink} href={`/orders/${bill.orderId}`}>{bill.orderNumber}</Link> },
  { label: "Total", cell: (bill: Bill) => formatSaleNpr(bill.totalNpr) },
  { label: "Payment method", cell: (bill: Bill) => historicalPaymentMethods[bill.paymentMethod] },
  { label: "Order type", cell: (bill: Bill) => historicalOrderTypes[bill.orderType] },
  { label: "Issued by", cell: (bill: Bill) => bill.staffName },
];

function HistoryList<T extends Order | Bill>({
  kind, cafeId, branches, defaultBranch, columns,
}: {
  kind: "orders" | "bills"; cafeId: string; branches: Branch[]; defaultBranch: string;
  columns: React.ComponentProps<typeof OperationsList<T>>["columns"];
}) {
  const [filters, setFilters] = useState<SalesFilters>({ branchId: defaultBranch, day: "", paymentMethod: "", status: "" });
  const title = kind === "orders" ? "Orders" : "Bills";
  const read = useCallback((cursor: CoreCursor | null) => listSales<T>(kind, cafeId, filters, cursor), [cafeId, kind, filters]);
  const history = useCorePage(JSON.stringify(filters), read);
  return (
    <>
      <PageHeader title={title} actions={
        <Link href="/pos" className={buttonStyles({ variant: "outline" })}>Point of sale</Link>
      } />
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 xl:grid-cols-4">
        <BranchField branches={branches} value={filters.branchId} onChange={(event) => setFilters({ ...filters, branchId: event.target.value })} />
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <TextField label="Date" type="date" value={filters.day} onChange={(event) => setFilters({ ...filters, day: event.target.value })} />
          </div>
          {filters.day && <Button className="h-11" variant="outline" onClick={() => setFilters({ ...filters, day: "" })}>Clear date</Button>}
        </div>
        {kind === "orders" && <SelectField label="Status" value={filters.status} options={statusOptions}
          onChange={(event) => setFilters({ ...filters, status: event.target.value as OrderStatus | "" })} />}
        <SelectField label="Payment method" value={filters.paymentMethod} options={paymentOptions}
          onChange={(event) => setFilters({ ...filters, paymentMethod: event.target.value as HistoricalPaymentMethod | "" })} />
      </div>
      {history.status === "error"
        ? <ApplicationState kind="error" title={`Unable to load ${kind}`} description={salesReadError(history.error, "Refresh the list and try again.")}
          onRetry={() => history.refresh()} />
        : <OperationsList title={title} status={history.status} rows={history.data?.rows ?? []} columns={columns}
          next={history.next} previous={history.previous} page={history.page} retry={() => history.refresh()}
          emptyTitle={kind === "orders" ? "No orders found for this period." : "No bills found."}
          emptyDescription="Choose another branch or change the filters." />}
    </>
  );
}

export function SalesHistory({ kind }: { kind: "orders" | "bills" }) {
  const workspace = useCafeWorkspace();
  const branches = workspace?.branches ?? [];
  const activeId = workspace?.activeBranch?.id ?? branches[0]?.id;
  if (!workspace || !activeId) return <>
    <PageHeader title={kind === "orders" ? "Orders" : "Bills"} />
    <EmptyState title="No branch available" description="Ask your cafe manager to check your branch access." />
  </>;
  const cafeId = workspace.activeCafe.id;
  const key = `${cafeId}/${activeId}`;
  return kind === "orders"
    ? <HistoryList key={key} kind={kind} cafeId={cafeId} branches={branches} defaultBranch={activeId} columns={orderColumns} />
    : <HistoryList key={key} kind={kind} cafeId={cafeId} branches={branches} defaultBranch={activeId} columns={billColumns} />;
}
