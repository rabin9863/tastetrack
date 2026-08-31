import { MessageSquareText, Star, Timer, Utensils } from "lucide-react";
import { AnalyticsFilters } from "@/components/analytics/AnalyticsFilters";
import { BreakdownList } from "@/components/analytics/BreakdownList";
import { InsightCard } from "@/components/analytics/InsightCard";
import { StatCard } from "@/components/analytics/StatCard";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";
import { reviewAnalytics } from "@/data/mock/analytics";

const icons = [MessageSquareText, Star, Utensils, Timer];

export default function ReviewAnalyticsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Demo view for sentiment, feedback themes and review trends. No external review API integration is active."
        eyebrow="Review Analytics"
        title="Review Analytics"
      />
      <DemoBanner />
      <AnalyticsFilters branchLabel="All Review Sources" />
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {reviewAnalytics.kpis.map((kpi, index) => {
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
          description="Sample feedback themes for future review intelligence."
          items={reviewAnalytics.themes}
          title="Feedback Themes"
        />
        <div className="grid gap-3">
          {reviewAnalytics.insights.map((insight) => (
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
