"use client";

import { Clock3, Coffee, ReceiptText, ShoppingBag, Trash2, Users } from "lucide-react";
import { useCallback } from "react";
import { ReportControls } from "@/components/analytics/ReportControls";
import { AnalyticsErrorState, AnalyticsLoading, NoAnalyticsBranch } from "@/components/analytics/ReportPresentation";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAdvancedAnalytics } from "@/hooks/useAdvancedAnalytics";
import { useAnalyticsBranch, useAnalyticsDates } from "@/hooks/useAnalyticsFilters";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { canReadAnalytics, listAnalytics } from "@/services/analytics";
import { readDailySales, readExpenseAnalytics, readHourlySales, readInventoryRanking, readProfitPeriod } from "@/services/analyticsReports";
import { postSale } from "@/services/sales";
import { unknownSaleClassification } from "@/types/sales";
import type { MenuEngineeringReport, RfmReport } from "@/utils/advancedAnalytics";
import { costCoverage } from "@/utils/menuCost";
import { comparisonText, formatAnalyticsDate, formatAnalyticsRange, formatPaisa, hourlyTrend, integerLabel, sumSales } from "@/utils/analyticsView";

export function BusinessInsightsReport() {
  const branch = useAnalyticsBranch();
  const dates = useAnalyticsDates();
  const { scope } = branch;
  const { range, previous } = dates;
  const { role } = useAuth();
  const { user, menu, rfm } = useAdvancedAnalytics();
  const workspace = useCafeWorkspace();
  const plan = workspace?.plan ?? null;
  const active = workspace?.hasEntitlements ?? false;
  const productAccess = canReadAnalytics("products", role, plan, active);
  const profitAccess = canReadAnalytics("profit", role, plan, active);
  const inventoryAccess = canReadAnalytics("inventory", role, plan, active);
  const read = useCallback(async () => {
    if (!scope) return null;
    const salesRows = await readDailySales(scope, range);
    const totals = sumSales(salesRows);
    const latestDay = salesRows.find(({ orderCount }) => orderCount > 0)?.businessDate;
    const responses = await Promise.allSettled([
      latestDay ? readHourlySales(scope, latestDay) : Promise.resolve([]),
      scope.branchId && productAccess ? listAnalytics("products", scope, null, { pageSize: 1 }).then(({ rows }) => rows) : Promise.resolve([]),
      profitAccess ? readProfitPeriod(scope, range) : Promise.resolve([]),
      scope.branchId && inventoryAccess ? readInventoryRanking(scope, null, true, 1).then(({ rows }) => rows) : Promise.resolve([]),
      scope.branchId && menu && user ? postSale<MenuEngineeringReport>(user, "/api/analytics/advanced", { ...scope, ...range, kind: "menu" }) : Promise.resolve(null),
      scope.branchId && rfm && user ? postSale<RfmReport>(user, "/api/analytics/advanced", { ...scope, kind: "rfm" }) : Promise.resolve(null),
      profitAccess && user && previous ? readExpenseAnalytics(user, scope, range, previous) : Promise.resolve(null),
    ]);
    return { totals, latestDay, responses };
  }, [inventoryAccess, menu, previous, productAccess, profitAccess, range, rfm, scope, user]);
  const state = useWorkspaceRead(read);
  const info = state.data;
  const cards: { label: string; headline: string; detail: string; icon: typeof Coffee }[] = [];
  if (info) {
    const [hours, products, profit, waste, engineering, segmentation, expenses] = info.responses;
    const knownOrderTypeSales = info.totals.netSalesPaisa - info.totals.unknownOrderTypeSalesPaisa;
    if (knownOrderTypeSales > 0) {
      const percent = integerLabel.format(100 * info.totals.takeawaySalesPaisa / knownOrderTypeSales);
      const basis = info.totals.unknownOrderTypeCount ? "net sales with a recorded order type" : "net sales";
      cards.push({ label: "Order mix", headline: `Takeaway generated ${percent}% of ${basis}.`,
        detail: `${formatPaisa(info.totals.takeawaySalesPaisa)} across ${integerLabel.format(info.totals.takeawayOrderCount)} takeaway ${info.totals.takeawayOrderCount === 1 ? "order" : "orders"} · ${formatAnalyticsRange(range)}`,
        icon: ShoppingBag });
    }
    const unknownPayment = info.totals.payments.unknown;
    if (unknownPayment?.orderCount) cards.push({
      label: "Payment method", headline: unknownSaleClassification,
      detail: `${formatPaisa(unknownPayment.salesPaisa)} in net sales across ${integerLabel.format(unknownPayment.orderCount)} paid ${unknownPayment.orderCount === 1 ? "order" : "orders"} · ${formatAnalyticsRange(range)}`,
      icon: ReceiptText,
    });
    if (info.totals.unknownOrderTypeCount) cards.push({
      label: "Order type", headline: unknownSaleClassification,
      detail: `${formatPaisa(info.totals.unknownOrderTypeSalesPaisa)} in net sales across ${integerLabel.format(info.totals.unknownOrderTypeCount)} ${info.totals.unknownOrderTypeCount === 1 ? "order" : "orders"} · ${formatAnalyticsRange(range)}`,
      icon: ShoppingBag,
    });
    if (hours.status === "fulfilled" && hours.value.length > 0 && info.latestDay) {
      const peak = hourlyTrend(hours.value).filter(({ orders }) => orders > 0)
        .sort((a, b) => b.value - a.value || b.orders - a.orders)[0];
      if (peak) cards.push({ label: "Peak hour", headline: `The highest sales hour started at ${peak.label}.`,
        detail: `${formatPaisa(Math.round(peak.value * 100))} in net sales · ${formatAnalyticsDate(info.latestDay)}`, icon: Clock3 });
    }
    const bestProduct = products.status === "fulfilled" ? products.value[0] : null;
    if (bestProduct && bestProduct.unitsSold > 0) cards.push({
      label: "Product ranking", headline: `${bestProduct.nameSnapshot} leads recorded lifetime unit sales.`,
      detail: `${integerLabel.format(bestProduct.unitsSold)} units · ${branch.label}`, icon: Coffee,
    });
    if (profit.status === "fulfilled" && profit.value.length) {
      const unknown = profit.value.reduce((sum, row) => sum + row.unknownCostUnits, 0);
      const coverage = costCoverage(info.totals.itemQuantity, unknown);
      if (coverage != null && coverage < 100) cards.push({
        label: "Cost coverage", headline: `${coverage.toFixed(1)}% of sold units have recorded costs.`,
        detail: `${integerLabel.format(unknown)} units are missing costs · ${formatAnalyticsRange(range)}`, icon: ReceiptText,
      });
    }
    if (expenses.status === "fulfilled" && expenses.value && previous) {
      const { total: now, previous: before } = expenses.value;
      if (before && now !== before) cards.push({
        label: "Recorded expenses", headline: `Recorded expenses ${now > before ? "increased" : "decreased"} ${comparisonText(now, before).replace(/^[-+]/, "")}.`,
        detail: `${formatPaisa(now)} vs ${formatPaisa(before)} · ${formatAnalyticsRange(previous)} comparison`, icon: ReceiptText,
      });
    }
    const star = engineering.status === "fulfilled" ? engineering.value?.rows.find(({ quadrant }) => quadrant === "Star") : null;
    if (star) cards.push({
      label: "Menu engineering", headline: `${star.name} is classified as a Star.`,
      detail: `${integerLabel.format(star.units)} units · ${formatPaisa(Math.round(star.marginPaisa!))} contribution margin per unit · ${formatAnalyticsRange(range)}`, icon: Coffee,
    });
    const highValueAtRisk = segmentation.status === "fulfilled" ? segmentation.value?.rows.filter(({ segment, m }) => segment === "At Risk" && m >= 4).length : 0;
    if (highValueAtRisk) cards.push({
      label: "Customer retention",
      headline: highValueAtRisk === 1 ? "1 high-value customer is currently At Risk." : `${highValueAtRisk} high-value customers are currently At Risk.`,
      detail: `Monetary score of 4 or 5 · Lifetime visits in ${branch.label}`, icon: Users,
    });
    const mostWaste = waste.status === "fulfilled" ? waste.value[0] : null;
    if (mostWaste && mostWaste.wasteCostPaisa > 0) cards.push({
      label: "Priced waste", headline: `${mostWaste.name} has the highest recorded waste cost.`,
      detail: `${formatPaisa(mostWaste.wasteCostPaisa)} · Lifetime totals for ${branch.label}`, icon: Trash2,
    });
  }

  return <>
    <PageHeader title="Business insights" description="Highlights from recorded sales, expenses, and inventory." />
    {scope ? <>
      <ReportControls branch={branch} dates={dates} />
      {state.status === "loading" ? <AnalyticsLoading label="Loading business insights" />
        : state.status === "error" ? <AnalyticsErrorState error={state.error} retry={state.retry} />
          : <>
            {info?.responses.some(({ status }) => status === "rejected") && (
              <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <p>Some supporting analytics couldn’t be loaded.</p><Button variant="outline" size="sm" onClick={state.retry}>Retry</Button>
              </div>
            )}
            {cards.length ? <div className="grid gap-4 sm:grid-cols-2">
              {cards.map(({ label, headline, detail, icon: Icon }) => (
                <article key={label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="flex items-center gap-2 text-sm font-medium text-slate-700"><Icon className="size-4 text-red-700" aria-hidden="true" />{label}</p>
                  <h2 className="mt-3 text-lg font-semibold leading-snug text-slate-950">{headline}</h2>
                  <p className="mt-2 text-sm text-slate-600">{detail}</p>
                </article>
              ))}
            </div> : <EmptyState title="More transaction history is needed to generate reliable insights."
              description="Record sales, expenses, or priced stock waste to see supported insights." />}
          </>}
    </> : <NoAnalyticsBranch />}
  </>;
}
