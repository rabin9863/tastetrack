import { Armchair, Lightbulb, Music, Users } from "lucide-react";
import { AnalyticsFilters } from "@/components/analytics/AnalyticsFilters";
import { BreakdownList } from "@/components/analytics/BreakdownList";
import { InsightCard } from "@/components/analytics/InsightCard";
import { StatCard } from "@/components/analytics/StatCard";
import { Badge } from "@/components/ui/Badge";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";
import { ambienceAnalytics } from "@/data/mock/analytics";

const icons = [Music, Lightbulb, Armchair, Users];

export default function AmbienceAnalyticsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Demo view for music, lighting, seating, occupancy and spending relationship exploration."
        eyebrow="Ambience Analytics"
        title="Ambience Analytics"
      />
      <DemoBanner />
      <AnalyticsFilters branchLabel="All Cafe Areas" />
      <Badge variant="warning">
        Observed relationships represent correlation and should not be interpreted automatically as causation.
      </Badge>
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {ambienceAnalytics.kpis.map((kpi, index) => {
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
          description="Conceptual relationships for future ambience analysis."
          items={ambienceAnalytics.relationships}
          title="Experience Relationships"
        />
        <div className="grid gap-3">
          {ambienceAnalytics.insights.map((insight) => (
            <InsightCard
              description={insight.description}
              key={insight.title}
              title={insight.title}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
