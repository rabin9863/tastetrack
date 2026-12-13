"use client";

import { useCallback, useState } from "react";
import { MenuEngineering, RfmOverview, useReportPage } from "@/components/analytics/AdvancedReports";
import { ReportControls } from "@/components/analytics/ReportControls";
import { AnalyticsErrorState, AnalyticsLoading, MetricGrid, NoAnalyticsBranch } from "@/components/analytics/ReportPresentation";
import { OperationsList } from "@/components/operations/OperationsList";
import { SelectField } from "@/components/operations/Fields";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAdvancedAnalytics } from "@/hooks/useAdvancedAnalytics";
import { useAnalyticsBranch, useAnalyticsDates } from "@/hooks/useAnalyticsFilters";
import { useCorePage } from "@/hooks/useCorePage";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { useAuth } from "@/providers/AuthProvider";
import { averagePaisa, listAnalytics } from "@/services/analytics";
import { readDailySales, readStaffRanking, readInventoryRanking } from "@/services/analyticsReports";
import { formatDate } from "@/services/cafeService";
import type { CoreCursor } from "@/services/coreFirestore";
import { postSale } from "@/services/sales";
import type { CanonicalCustomerActivity, CustomerAnalyticsSummary, ProductAnalytics } from "@/types/analytics";
import { formatPaisa, integerLabel, sumSales } from "@/utils/analyticsView";
import { unknownSaleClassification } from "@/types/sales";

const integer = (value: number) => integerLabel.format(value);
const recentDate = (value: Parameters<typeof formatDate>[0]) => formatDate(value);
const quantityFormat = new Intl.NumberFormat("en-NP", { maximumFractionDigits: 3 });

const productColumns = [
  { label: "Product", cell: (row: ProductAnalytics) => row.nameSnapshot },
  { label: "Units sold", cell: (row: ProductAnalytics) => integer(row.unitsSold) },
  { label: "Net revenue", cell: (row: ProductAnalytics) => formatPaisa(row.revenuePaisa) },
  { label: "Estimated cost", cell: (row: ProductAnalytics) => row.unknownCostUnits === 0 ? formatPaisa(row.estimatedCostPaisa) : "Unavailable" },
  { label: "Estimated gross profit", cell: (row: ProductAnalytics) => row.unknownCostUnits === 0 ? formatPaisa(row.estimatedProfitPaisa) : "Unavailable" },
  { label: "Orders", cell: (row: ProductAnalytics) => integer(row.orderCount) },
  { label: "Average selling price", cell: (row: ProductAnalytics) => formatPaisa(averagePaisa(row.revenuePaisa, row.unitsSold)) },
  { label: "Missing cost units", cell: (row: ProductAnalytics) => integer(row.unknownCostUnits) },
];

type CustomerRank = CanonicalCustomerActivity;
const customerColumns = [
  { label: "Customer", cell: (row: CustomerRank) => row.name },
  { label: "Spend", cell: (row: CustomerRank) => formatPaisa(row.totalSpentPaisa) },
  { label: "Orders", cell: (row: CustomerRank) => integer(row.totalOrders) },
  { label: "Visits", cell: (row: CustomerRank) => integer(row.totalVisits) },
  { label: "Last visit", cell: (row: CustomerRank) => recentDate(row.lastVisitAt) },
];

type StaffRank = Awaited<ReturnType<typeof readStaffRanking>>["rows"][number];
const staffColumns = [
  { label: "Staff name", cell: (row: StaffRank) => row.name },
  { label: "Orders", cell: (row: StaffRank) => integer(row.orderCount) },
  { label: "Net sales", cell: (row: StaffRank) => formatPaisa(row.netSalesPaisa) },
  { label: "Items sold", cell: (row: StaffRank) => integer(row.itemQuantity) },
  { label: "Average order value", cell: (row: StaffRank) => formatPaisa(averagePaisa(row.netSalesPaisa, row.orderCount)) },
  { label: "Discounts", cell: (row: StaffRank) => formatPaisa(row.discountPaisa) },
  { label: "Dine-in", cell: (row: StaffRank) => integer(row.dineInOrders) },
  { label: "Takeaway", cell: (row: StaffRank) => integer(row.takeawayOrders) },
  { label: unknownSaleClassification, cell: (row: StaffRank) => integer(row.unknownOrderTypeOrders ?? 0) },
];

type InventoryRank = Awaited<ReturnType<typeof readInventoryRanking>>["rows"][number];
const quantity = (milli: number, unit: InventoryRank["unit"]) => `${quantityFormat.format(milli / 1000)}${unit ? ` ${unit}` : ""}`;
const inventoryColumns = [
  { label: "Inventory item", cell: (row: InventoryRank) => row.name },
  { label: "Purchases", cell: (row: InventoryRank) => quantity(row.purchasedQuantityMilli, row.unit) },
  { label: "Usage", cell: (row: InventoryRank) => quantity(row.usedQuantityMilli, row.unit) },
  { label: "Waste", cell: (row: InventoryRank) => quantity(row.wastedQuantityMilli, row.unit) },
  { label: "Adjustments", cell: (row: InventoryRank) => quantity(row.adjustmentQuantityMilli, row.unit) },
  { label: "Waste cost", cell: (row: InventoryRank) => <span>
    {formatPaisa(row.wasteCostPaisa)}
    {row.wasteWithoutCostQuantityMilli > 0 && <span className="block text-xs text-slate-600">{quantity(row.wasteWithoutCostQuantityMilli, row.unit)} unpriced</span>}
  </span> },
  { label: "Last movement", cell: (row: InventoryRank) => recentDate(row.lastMovementAt) },
];

function sortControl(label: string, value: string, set: (value: string) => void, options: { value: string; label: string }[]) {
  return <div className="max-w-56">
    <SelectField label={label} value={value} options={options} onChange={(event) => set(event.target.value)} />
  </div>;
}

export function ProductAnalyticsPage() {
  const branch = useAnalyticsBranch(false);
  const dates = useAnalyticsDates();
  const { menu } = useAdvancedAnalytics();
  const { scope } = branch;
  const read = useCallback((cursor: CoreCursor | null) => scope ? listAnalytics("products", scope, cursor) : Promise.resolve({ rows: [], next: null }), [scope]);
  const state = useCorePage(JSON.stringify(scope), read);
  return <>
    <PageHeader title="Product analytics" description="Rank products by units sold, using recorded prices and estimated costs." />
    {scope ? <>
      <ReportControls branch={branch} dates={menu ? dates : undefined} />
      {menu && <MenuEngineering key={JSON.stringify([scope, dates.range])} scope={scope} range={dates.range} />}
      <p className="text-sm text-slate-600">Product aggregates cover lifetime sales for this branch. Estimated profit requires costs for all recorded units.</p>
      {state.status === "error" ? <AnalyticsErrorState error={state.error} retry={state.retry} /> :
        <OperationsList {...state} title="Product ranking" columns={productColumns}
          emptyTitle="No product sales recorded." emptyDescription="Paid orders will populate the product ranking." rows={state.data?.rows ?? []} />}
    </> : <NoAnalyticsBranch />}
  </>;
}

export function CustomerAnalyticsPage() {
  const branch = useAnalyticsBranch(false);
  const dates = useAnalyticsDates();
  const { scope } = branch;
  const { user } = useAuth();
  const { rfm } = useAdvancedAnalytics();
  const [sort, setSort] = useState("top");
  const loadTotals = useCallback(() => scope && user
    ? postSale<CustomerAnalyticsSummary & { rows: CustomerRank[] }>(user, "/api/analytics/summary", { ...scope, kind: "customers" })
    : Promise.resolve(null), [scope, user]);
  const loadOrders = useCallback(async () => scope && user ? sumSales(await readDailySales(user, scope, dates.range)) : null, [dates.range, scope, user]);
  const totals = useWorkspaceRead(loadTotals);
  const orders = useWorkspaceRead(loadOrders);
  const ranking = [...(totals.data?.rows ?? [])].sort((a, b) => sort === "recent"
    ? (b.lastVisitAt ?? "").localeCompare(a.lastVisitAt ?? "") || a.id.localeCompare(b.id)
    : b.totalSpentPaisa - a.totalSpentPaisa || a.id.localeCompare(b.id));
  const table = useReportPage(ranking);
  return <>
    <PageHeader title="Customer analytics" description="Explore linked customers, spend, and repeat visits." />
    {scope ? <>
      <ReportControls branch={branch} dates={dates} />
      {rfm && <RfmOverview key={JSON.stringify(scope)} scope={scope} />}
      <section className="space-y-3" aria-label="Lifetime customer activity">
        <h2 className="text-lg font-semibold">Lifetime customer activity</h2>
        {totals.status === "loading" ? <AnalyticsLoading cards={5} label="Loading customer totals" />
          : totals.status === "error" ? <AnalyticsErrorState error={totals.error} retry={totals.retry} />
            : totals.data && <MetricGrid metrics={[
              { label: "Linked customers who purchased", value: totals.data.customerCount },
              { label: "Returning customers", value: totals.data.returningCount, help: "At least two recorded orders" },
              { label: "Customer-linked sales", value: totals.data.totalSpentPaisa, unit: "money" },
              { label: "Average customer spend", value: averagePaisa(totals.data.totalSpentPaisa, totals.data.customerCount), unit: "money" },
              { label: "Average visits per customer", value: totals.data.customerCount ? totals.data.visits / totals.data.customerCount : 0, unit: "decimal" },
            ]} />}
      </section>
      <section className="space-y-3" aria-label="Customer order mix">
        <h2 className="text-lg font-semibold">Order mix for selected dates</h2>
        {orders.status === "loading" ? <AnalyticsLoading label="Loading customer order mix" />
          : orders.status === "error" ? <AnalyticsErrorState error={orders.error} retry={orders.retry} />
            : orders.data && <MetricGrid metrics={[
              { label: "Linked customer orders", value: orders.data.customerLinkedOrderCount },
              { label: "Walk-in orders", value: orders.data.walkInOrderCount },
            ]} />}
      </section>
      {!!totals.data?.unresolved && <p role="status" className="text-sm text-amber-900">Customer records awaiting a phone merge are excluded from the lifetime metrics and rankings.</p>}
      {sortControl("Customer ranking", sort, (value) => { setSort(value); table.reset(); }, [{ value: "top", label: "Top customers by spend" }, { value: "recent", label: "Most recent customers" }])}
      {totals.status !== "error" && <OperationsList {...table} status={totals.status} retry={totals.retry}
        title={sort === "recent" ? "Recent customers" : "Top customers"} columns={customerColumns}
        emptyTitle="No linked customer sales recorded." emptyDescription="Link a customer at checkout to build their purchase history." />}
    </> : <NoAnalyticsBranch />}
  </>;
}

export function StaffAnalyticsPage() {
  const branch = useAnalyticsBranch(false);
  const { scope } = branch;
  const read = useCallback((cursor: CoreCursor | null) => scope ? readStaffRanking(scope, cursor) : Promise.resolve({ rows: [], next: null }), [scope]);
  const state = useCorePage(JSON.stringify(scope), read);
  return <>
    <PageHeader title="Staff analytics" description="Paid orders attributed to the staff profile linked to the bill issuer." />
    {scope ? <>
      <ReportControls branch={branch} />
      {state.status === "error" ? <AnalyticsErrorState error={state.error} retry={state.retry} /> :
        <OperationsList {...state} title="Staff ranking" columns={staffColumns} rows={state.data?.rows ?? []}
          emptyTitle="No attributed staff sales recorded." emptyDescription="Sales are attributed when the bill issuer has a linked staff profile." />}
    </> : <NoAnalyticsBranch />}
  </>;
}

export function InventoryAnalyticsPage() {
  const branch = useAnalyticsBranch(false);
  const { scope } = branch;
  const { user } = useAuth();
  const [sort, setSort] = useState("recent");
  const read = useCallback((cursor: CoreCursor | null) => scope
    ? readInventoryRanking(scope, cursor, sort === "waste") : Promise.resolve({ rows: [], next: null }), [scope, sort]);
  const readWaste = useCallback(() => scope && user
    ? postSale<{ wasteCostPaisa: number }>(user, "/api/analytics/summary", { ...scope, kind: "inventory" }) : Promise.resolve(null), [scope, user]);
  const waste = useWorkspaceRead(readWaste);
  const state = useCorePage(JSON.stringify([scope, sort]), read);
  return <>
    <PageHeader title="Inventory analytics" description="Purchase, usage, waste, and adjustment totals by ingredient." />
    {scope ? <>
      <ReportControls branch={branch} />
      {waste.status === "loading" ? <AnalyticsLoading cards={1} label="Loading waste cost" />
        : waste.status === "error" ? <AnalyticsErrorState error={waste.error} retry={waste.retry} />
          : waste.data && <MetricGrid metrics={[{ label: "Recorded waste cost", value: waste.data.wasteCostPaisa, unit: "money",
            help: "Waste with an explicit unit cost" }]} />}
      {sortControl("Inventory ranking", sort, setSort, [{ value: "recent", label: "Latest movement" }, { value: "waste", label: "Top wasted items by cost" }])}
      {state.status === "error" ? <AnalyticsErrorState error={state.error} retry={state.retry} /> :
        <OperationsList {...state} title={sort === "waste" ? "Top wasted items" : "Inventory movements"} columns={inventoryColumns} rows={state.data?.rows ?? []}
          emptyTitle={sort === "waste" ? "No priced waste recorded." : "No inventory movements recorded."}
          emptyDescription={sort === "waste" ? "Switch to latest movement to see quantities with missing costs." : "Movement totals appear once stock activity is recorded."} />}
      <Card className="border-slate-200">
        <CardHeader className="pb-3"><CardTitle>Movement history</CardTitle><CardDescription>Recorded activity by item</CardDescription></CardHeader>
        <CardContent><p className="text-sm text-slate-600">The current aggregates store cumulative quantities and each item’s latest movement date. A daily movement trend needs period-level inventory totals.</p></CardContent>
      </Card>
    </> : <NoAnalyticsBranch />}
  </>;
}
