import { ReceiptText, ShoppingBag, Users, WalletCards } from "lucide-react";
import { AnalyticsFilters } from "@/components/analytics/AnalyticsFilters";
import { BreakdownList } from "@/components/analytics/BreakdownList";
import { ChartCard } from "@/components/analytics/ChartCard";
import { DataTable } from "@/components/analytics/DataTable";
import { InsightCard } from "@/components/analytics/InsightCard";
import { StatCard } from "@/components/analytics/StatCard";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionHeader } from "@/components/ui/SectionHeader";
import {
  ownerBusinessInsights,
  ownerCustomerMix,
  ownerDashboardKpis,
  ownerPaymentMethods,
  ownerRecentActivity,
  ownerRevenueTrend,
  ownerSalesByHour,
  ownerTopProducts,
} from "@/data/mock/dashboard";

const statIcons = [WalletCards, ShoppingBag, Users, ReceiptText];

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Here is how your cafe is performing."
        eyebrow="Cafe Owner Dashboard"
        title="Good morning"
      />
      <DemoBanner />
      <AnalyticsFilters branchLabel="All Nepal Branches" />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {ownerDashboardKpis.map((stat, index) => {
          const Icon = statIcons[index];
          return (
            <StatCard
              helper={stat.helper}
              icon={Icon}
              key={stat.label}
              label={stat.label}
              value={stat.value}
            />
          );
        })}
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.35fr_0.65fr]">
        <ChartCard
          data={ownerRevenueTrend}
          description="Sample demo data for owner dashboard review."
          title="Revenue Overview"
          valuePrefix="NPR "
        />
        <div className="space-y-5">
          <SectionHeader
            eyebrow="Business Insights"
            title="Signals worth checking."
            description="Demo insights use sample data and are not production calculations."
          />
          <div className="grid gap-3">
            {ownerBusinessInsights.slice(0, 3).map((insight) => (
              <InsightCard
                description={insight.description}
                key={insight.title}
                title={insight.title}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-3">
        <BreakdownList
          description="Demo busy-hour pattern for cafe operations."
          items={ownerSalesByHour}
          title="Sales by Hour"
        />
        <BreakdownList
          description="Demo view of visit composition."
          items={ownerCustomerMix}
          title="Customer Mix"
        />
        <BreakdownList
          description="Sample Nepal-relevant payment categories."
          items={ownerPaymentMethods}
          title="Payment Method Distribution"
        />
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <DataTable
          columns={["Product", "Category", "Revenue", "Status"]}
          description="Sample product movement for the selected period."
          rows={ownerTopProducts}
          title="Top Products"
        />
        <DataTable
          columns={["When", "Activity", "Role"]}
          description="Demo activity stream for later audit and collaboration views."
          rows={ownerRecentActivity}
          title="Recent Business Activity"
        />
      </section>
    </div>
  );
}
