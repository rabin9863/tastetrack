import type { ReactNode } from "react";
import { BarChart3, Table2 } from "lucide-react";
import { AnalyticsFilters } from "@/components/analytics/AnalyticsFilters";
import { BreakdownList } from "@/components/analytics/BreakdownList";
import { ChartCard } from "@/components/analytics/ChartCard";
import { DataTable } from "@/components/analytics/DataTable";
import { InsightCard } from "@/components/analytics/InsightCard";
import { StatCard } from "@/components/analytics/StatCard";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionHeader } from "@/components/ui/SectionHeader";
import type { AnalyticsPageData } from "@/data/mock/analytics";

interface AnalyticsPageProps {
  data: AnalyticsPageData;
  children?: ReactNode;
}

export function AnalyticsPage({ data, children }: AnalyticsPageProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        description={data.description}
        eyebrow={data.eyebrow}
        title={data.title}
      />
      <DemoBanner />
      <AnalyticsFilters branchLabel="All Nepal Branches" />
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {data.kpis.map((kpi) => (
          <StatCard
            helper={kpi.helper}
            icon={BarChart3}
            key={kpi.label}
            label={kpi.label}
            value={kpi.value}
          />
        ))}
      </section>
      <section className="grid gap-5 xl:grid-cols-[1.35fr_0.65fr]">
        <ChartCard
          data={data.chartData}
          description={data.chartDescription}
          title={data.chartTitle}
          valuePrefix={data.valuePrefix}
        />
        <BreakdownList
          description={data.breakdownDescription}
          items={data.breakdownItems}
          title={data.breakdownTitle}
        />
      </section>
      {children}
      <section className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
        <div className="space-y-4">
          <SectionHeader
            eyebrow="Business Insights"
            title="What to review next."
            description="Demo insights show the type of guidance planned for this module."
          />
          <div className="grid gap-3">
            {data.insights.map((insight) => (
              <InsightCard
                description={insight.description}
                key={insight.title}
                title={insight.title}
              />
            ))}
          </div>
        </div>
        <DataTable
          columns={data.tableColumns}
          description={data.tableDescription}
          rows={data.tableRows}
          title={data.tableTitle}
        />
      </section>
      <div className="rounded-lg border border-[color:var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--muted-foreground)]">
        <Table2 className="mr-2 inline h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
        Dashboard tables are preview interfaces. Production analytics should read
        aggregated summary documents in later milestones.
      </div>
    </div>
  );
}
