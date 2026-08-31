import { Gift, ReceiptText, ShoppingBag, WalletCards } from "lucide-react";
import { BreakdownList } from "@/components/analytics/BreakdownList";
import { ChartCard } from "@/components/analytics/ChartCard";
import { DataTable } from "@/components/analytics/DataTable";
import { StatCard } from "@/components/analytics/StatCard";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  customerKpis,
  customerPreferences,
  customerSpendingTrend,
  recentCustomerOrders,
} from "@/data/mock/customer";

const icons = [WalletCards, ShoppingBag, ReceiptText, Gift];

export default function CustomerDashboardPage() {
  const [columns, ...rows] = recentCustomerOrders;

  return (
    <div className="space-y-6">
      <PageHeader
        description="Demo customer dashboard for personal spending, visits, rewards and recent orders."
        eyebrow="Customer"
        title="Customer Dashboard"
      />
      <DemoBanner />
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {customerKpis.map((kpi, index) => {
          const Icon = icons[index];
          return (
            <StatCard
              helper={kpi.helper}
              icon={Icon}
              key={kpi.label}
              label={kpi.label}
              value={kpi.value}
            />
          );
        })}
      </section>
      <section className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <ChartCard
          data={customerSpendingTrend}
          description="Demo spending trend using NPR values."
          title="Spending Trend"
          valuePrefix="NPR "
        />
        <BreakdownList
          description="Sample favourite product pattern."
          items={customerPreferences}
          title="Favourite Product"
        />
      </section>
      <DataTable
        columns={columns}
        description="Demo customer order history. Production data is not connected yet."
        rows={rows}
        title="Recent Orders"
      />
    </div>
  );
}
