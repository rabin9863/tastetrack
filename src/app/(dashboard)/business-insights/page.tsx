import { Lightbulb, PackageSearch, TrendingUp, Users } from "lucide-react";
import { InsightCard } from "@/components/analytics/InsightCard";
import { StatCard } from "@/components/analytics/StatCard";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";
import { ownerBusinessInsights } from "@/data/mock/dashboard";

const insightAreas = [
  { label: "Sales Pattern", value: "Evening", helper: "Demo insight category", icon: TrendingUp },
  { label: "Customer Pattern", value: "Returning", helper: "Demo insight category", icon: Users },
  { label: "Menu Pattern", value: "Category Watch", helper: "Demo insight category", icon: Lightbulb },
  {
    label: "Inventory Pattern",
    value: "Threshold",
    helper: "Demo insight category",
    icon: PackageSearch,
  },
];

export default function BusinessInsightsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Demo insight workspace for turning cafe analytics into practical review areas."
        eyebrow="Business Insights"
        title="Business Insights"
      />
      <DemoBanner />
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {insightAreas.map((area) => (
          <StatCard
            helper={area.helper}
            icon={area.icon}
            key={area.label}
            label={area.label}
            value={area.value}
          />
        ))}
      </section>
      <section className="grid gap-4 md:grid-cols-2">
        {ownerBusinessInsights.map((insight) => (
          <InsightCard
            description={insight.description}
            key={insight.title}
            title={insight.title}
          />
        ))}
      </section>
    </div>
  );
}
