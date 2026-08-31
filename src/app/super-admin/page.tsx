import { Building2, CreditCard, Store, Users } from "lucide-react";
import { BreakdownList } from "@/components/analytics/BreakdownList";
import { ChartCard } from "@/components/analytics/ChartCard";
import { DataTable } from "@/components/analytics/DataTable";
import { StatCard } from "@/components/analytics/StatCard";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  platformKpis,
  platformPlanDistribution,
  platformUsagePreview,
  recentRegistrations,
} from "@/data/mock/superAdmin";

const icons = [Building2, Store, Users, CreditCard];

export default function SuperAdminDashboardPage() {
  const [columns, ...rows] = recentRegistrations;

  return (
    <div className="space-y-6">
      <PageHeader
        description="Platform overview for cafes, trials, subscriptions, registrations and usage previews."
        eyebrow="Super Admin"
        title="Platform Overview"
      />
      <DemoBanner />
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {platformKpis.map((kpi, index) => {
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
          data={platformUsagePreview}
          description="Demo activity preview for platform modules."
          title="Platform Usage Preview"
        />
        <BreakdownList
          description="Sample distribution of plans across cafes."
          items={platformPlanDistribution}
          title="Plan Distribution"
        />
      </section>
      <DataTable
        columns={columns}
        description="Demo-only platform registration list."
        rows={rows}
        title="Recent Registrations"
      />
    </div>
  );
}
