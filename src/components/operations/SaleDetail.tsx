"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { OperationEditor } from "@/components/operations/OperationEditor";
import { OrderStatusBadge } from "@/components/operations/SalesHistory";
import { ApplicationState } from "@/components/ui/ApplicationState";
import { Button, buttonStyles } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PanelSkeleton } from "@/components/ui/PanelSkeleton";
import { hasPermission } from "@/config/roles";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { formatSalesDate, readSale, salesReadError, submitOrderCancellation } from "@/services/sales";
import { historicalOrderTypes, historicalPaymentMethods, type Bill, type Order, type OrderItemSnapshot } from "@/types/sales";
import { CoreValidationError } from "@/utils/coreValidation";
import { formatSaleNpr } from "@/utils/saleMath";

function LineItems({ items }: { items: OrderItemSnapshot[] }) {
  return (
    <table className="w-full text-left text-sm">
      <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
        <tr>
          <th scope="col" className="px-3 py-3">Item</th>
          <th scope="col" className="px-3 py-3 text-right">Qty</th>
          <th scope="col" className="px-3 py-3 text-right">Rate</th>
          <th scope="col" className="px-3 py-3 text-right">Amount</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {items.map((item, index) => (
          <tr key={`${item.menuItemId}-${index}`}>
            <th scope="row" className="break-words px-3 py-3 font-medium text-slate-950">{item.name}{item.categoryNameSnapshot && <span className="block text-xs font-normal text-slate-600">{item.categoryNameSnapshot}</span>}</th>
            <td className="px-3 py-3 text-right tabular-nums">{item.quantity}</td>
            <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{formatSaleNpr(item.unitPriceNpr)}</td>
            <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{formatSaleNpr(item.lineTotalNpr)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SaleTotals({ sale }: { sale: Bill | Order }) {
  const percentage = "discountType" in sale && sale.discountType === "percentage" ? sale.discountValue : null;
  return (
    <dl className="space-y-2 border-t border-slate-200 pt-4 text-sm tabular-nums">
      <div className="flex justify-between gap-3"><dt>Subtotal</dt><dd>{formatSaleNpr(sale.subtotalNpr)}</dd></div>
      <div className="flex justify-between gap-3"><dt>Discount{percentage !== null && ` (${percentage}%)`}</dt><dd>{formatSaleNpr(sale.discountNpr)}</dd></div>
      {(sale.historicalAdjustmentNpr ?? 0) < 0 && <div className="flex justify-between gap-3">
        <dt>Historical adjustment</dt><dd>+{formatSaleNpr(Math.abs(sale.historicalAdjustmentNpr!))}</dd>
      </div>}
      <div className="flex justify-between gap-3 border-t border-slate-200 pt-3 text-lg font-bold"><dt>Grand total</dt><dd>{formatSaleNpr(sale.totalNpr)}</dd></div>
    </dl>
  );
}

function DetailValue({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0"><dt className="text-xs text-slate-600">{label}</dt><dd className="break-words text-sm font-medium text-slate-950">{children}</dd></div>;
}

function BackToList({ kind }: { kind: "orders" | "bills" }) {
  return <Link className={buttonStyles({ variant: "outline" })} href={`/${kind}`}>
    <ArrowLeft className="size-4" aria-hidden="true" /> Back to {kind}
  </Link>;
}

function Receipt({ bill, print }: { bill: Bill; print: boolean }) {
  const printed = useRef(false);
  useEffect(() => {
    if (!print || printed.current) return;
    const frame = requestAnimationFrame(() => {
      printed.current = true;
      window.print();
    });
    return () => cancelAnimationFrame(frame);
  }, [print]);

  return (
    <>
      <div className="sales-print-controls mx-auto flex w-full max-w-2xl flex-wrap gap-2">
        <BackToList kind="bills" />
        <Link href={`/orders/${bill.orderId}`} className={buttonStyles({ variant: "outline" })}>View order</Link>
        <Button className="ml-auto" onClick={() => window.print()}><Printer className="size-4" aria-hidden="true" /> Print Bill</Button>
      </div>
      <article aria-label="Receipt" className="sales-receipt mx-auto w-full max-w-2xl space-y-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-7">
        <header className="border-b border-slate-200 pb-4">
          <p className="font-semibold text-slate-900">{bill.cafeName}</p>
          <p className="text-sm text-slate-600">{bill.branchName}</p>
          {bill.receipt?.address && <p className="text-sm text-slate-600">{bill.receipt.address}</p>}
          {bill.receipt?.phone && <p className="text-sm text-slate-600">{bill.receipt.phone}</p>}
          {bill.receipt?.email && <p className="break-words text-sm text-slate-600">{bill.receipt.email}</p>}
          {bill.receipt?.panNumber && <p className="text-sm text-slate-600">PAN {bill.receipt.panNumber}</p>}
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">Receipt</h1>
          <p className="text-sm font-medium text-slate-700">{bill.billNumber}</p>
        </header>
        <dl className="grid grid-cols-2 gap-3">
          <DetailValue label="Issued">{formatSalesDate(bill.issuedAt)}</DetailValue>
          <DetailValue label="Order">{bill.orderNumber}</DetailValue>
          {bill.tableName && <DetailValue label="Table">{bill.tableName}</DetailValue>}
          {bill.customerName && <DetailValue label="Customer">{bill.customerName}</DetailValue>}
          <DetailValue label="Payment method">{historicalPaymentMethods[bill.paymentMethod]}</DetailValue>
          {bill.staffName && <DetailValue label="Issued by">{bill.staffName}</DetailValue>}
          {bill.source === "import" && <>
            <DetailValue label="Order type">{historicalOrderTypes[bill.orderType]}</DetailValue>
            <DetailValue label="Source">Historical import</DetailValue>
          </>}
        </dl>
        <div className="overflow-x-auto"><LineItems items={bill.items} /></div>
        <SaleTotals sale={bill} />
      </article>
    </>
  );
}

function OrderDocument({ order, refresh }: { order: Order; refresh: () => void }) {
  const { role, user } = useAuth();
  const [cancelling, setCancelling] = useState(false);
  const paid = order.paymentStatus === "paid" || Boolean(order.billId);
  const canCancel = Boolean(user) && hasPermission(role, "orders:cancel")
    && !paid && order.paymentStatus === "unpaid" && ["open", "draft", "confirmed"].includes(order.status);
  const openLink = order.status !== "open" ? null : order.tableId ? `/tables/${order.tableId}` : `/takeaway/${order.id}`;
  return (
    <>
      <PageHeader title={order.orderNumber} description={`${order.cafeName} · ${order.branchName}`} actions={<>
        <BackToList kind="orders" />
        {openLink && hasPermission(role, "orders:create") && <Link className={buttonStyles()} href={openLink}>Resume order</Link>}
        {order.billId && <Link className={buttonStyles()} href={`/bills/${order.billId}`}>View bill</Link>}
        {canCancel && <Button onClick={() => setCancelling(true)} variant="outline">Cancel order</Button>}
      </>} />
      <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <DetailValue label="Status"><OrderStatusBadge status={order.status} /></DetailValue>
          <DetailValue label="Customer">{order.customerName ?? "Walk-in Customer"}</DetailValue>
          <DetailValue label="Staff">{order.staffName || "—"}</DetailValue>
          {order.source === "import" && <DetailValue label="Source">Historical import</DetailValue>}
          <DetailValue label="Order type">{historicalOrderTypes[order.orderType]}</DetailValue>
          {order.tableName && <DetailValue label="Table">{order.tableName}</DetailValue>}
          <DetailValue label="Payment status"><span className="capitalize">{order.paymentStatus}</span></DetailValue>
          <DetailValue label="Payment method">{order.paymentMethod ? historicalPaymentMethods[order.paymentMethod] : "—"}</DetailValue>
          <DetailValue label="Created">{formatSalesDate(order.createdAt)}</DetailValue>
          {order.confirmedAt && <DetailValue label="Confirmed">{formatSalesDate(order.confirmedAt)}</DetailValue>}
          {order.completedAt && <DetailValue label="Completed">{formatSalesDate(order.completedAt)}</DetailValue>}
          {order.cancelledAt && <DetailValue label="Cancelled">{formatSalesDate(order.cancelledAt)}</DetailValue>}
          <DetailValue label="Last updated">{formatSalesDate(order.updatedAt)}</DetailValue>
        </dl>
        {order.notes && <dl><DetailValue label="Notes">{order.notes}</DetailValue></dl>}
        <div className="overflow-x-auto rounded-lg border border-slate-200"><LineItems items={order.items} /></div>
        <div className="ml-auto max-w-md"><SaleTotals sale={order} /></div>
        {paid && hasPermission(role, "orders:cancel") && <p className="text-sm text-slate-600">Refund workflow not implemented.</p>}
      </section>
      {cancelling && user && <OperationEditor title="Cancel this order?"
        description={`The order will be marked cancelled.${order.status === "open" && order.tableId ? " The table will become available." : ""}${order.status !== "open" ? " Any stock deducted for this order will be restored." : ""} This action cannot be undone.`}
        destructive cancelLabel="Keep Order" submitLabel="Cancel Order" onClose={() => setCancelling(false)} onSuccess={refresh}
        onSave={async () => {
          try {
            await submitOrderCancellation(user, order);
          } catch (error) {
            throw new CoreValidationError(error instanceof Error ? error.message : "This order couldn’t be cancelled.");
          }
        }} />}
    </>
  );
}

export function SaleDetail({ kind, id, print = false }: { kind: "orders" | "bills"; id: string; print?: boolean }) {
  const cafeId = useCafeWorkspace()?.activeCafe.id;
  const read = useCallback(() => cafeId ? readSale<Order | Bill>(kind, cafeId, id) : Promise.resolve(null), [cafeId, kind, id]);
  const detail = useWorkspaceRead(read);
  const name = kind === "orders" ? "order" : "bill";
  if (detail.status === "loading") return <PanelSkeleton label={`Loading ${name}`} />;
  if (detail.status === "error") return <ApplicationState title={`Unable to open ${name}`}
    description={salesReadError(detail.error, "Check your connection, then try again.")} kind="error" onRetry={detail.retry}>
    <BackToList kind={kind} />
  </ApplicationState>;
  if (!detail.data) return <EmptyState title={kind === "orders" ? "Order not found" : "Bill not found"}
    description="Open a record from this cafe’s history." action={<BackToList kind={kind} />} />;
  return "issuedAt" in detail.data ? <Receipt key={id} bill={detail.data} print={print} />
    : <OrderDocument key={id} order={detail.data} refresh={detail.retry} />;
}
