import { Boxes, Clock3, PackageSearch, TriangleAlert } from "lucide-react";
import { AnalyticsFilters } from "@/components/analytics/AnalyticsFilters";
import { BreakdownList } from "@/components/analytics/BreakdownList";
import { DataTable } from "@/components/analytics/DataTable";
import { InsightCard } from "@/components/analytics/InsightCard";
import { StatCard } from "@/components/analytics/StatCard";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { inventoryAnalytics } from "@/data/mock/analytics";

const icons = [Boxes, TriangleAlert, PackageSearch, Clock3];

export default function InventoryAnalyticsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Demo view for inventory value, low-stock indicators, stock movement, sell-through and planned stock-out estimation."
        eyebrow="Inventory Analytics"
        title="Inventory Analytics"
      />
      <DemoBanner />
      <AnalyticsFilters branchLabel="All Nepal Branches" />
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {inventoryAnalytics.kpis.map((kpi, index) => {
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
      <section className="grid gap-5 lg:grid-cols-[1fr_0.9fr]">
        <BreakdownList
          description="Demo stock movement categories for the future inventory workspace."
          items={inventoryAnalytics.movement}
          title="Stock Movement"
        />
        <div className="space-y-4">
          <SectionHeader
            eyebrow="Business Insights"
            title="Stock decisions need small reads."
            description="Future inventory dashboards should use summary documents, not full stock history scans."
          />
          {inventoryAnalytics.insights.map((insight) => (
            <InsightCard
              description={insight.description}
              key={insight.title}
              title={insight.title}
            />
          ))}
        </div>
      </section>
      <DataTable
        columns={["Item", "Category", "Status", "Next Action"]}
        description="Demo-only table for inventory review."
        rows={[
          ["Milk", "Ingredient", "Approaching threshold", "Review supplier order"],
          ["Coffee Beans", "Ingredient", "Fast moving", "Monitor usage"],
          ["Paper Cups", "Packaging", "Steady", "No action"],
        ]}
        title="Inventory Review Preview"
      />
    </div>
  );
}
