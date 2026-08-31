import { Clock3, LineChart, PackageSearch, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";
import { forecastingPreview } from "@/data/mock/analytics";

const icons = [TrendingUp, LineChart, Clock3, PackageSearch];

export default function ForecastingPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Conceptual workspace for forecasting capabilities planned after reliable historical summaries exist."
        eyebrow="Forecasting"
        title="Planned Advanced Analytics"
      />
      <DemoBanner />
      <Card className="border-amber-200 bg-[var(--warning-soft)]">
        <CardContent className="p-5">
          <Badge variant="warning">Planned Advanced Analytics</Badge>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--muted-foreground)]">
            Forecasting is not implemented in this milestone. No prediction accuracy,
            demand estimate, or machine-learning result is shown here.
          </p>
        </CardContent>
      </Card>
      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {forecastingPreview.modules.map((module, index) => {
          const Icon = icons[index];
          return (
            <Card key={module}>
              <CardContent className="p-5">
                <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="text-base font-semibold text-[var(--foreground)]">{module}</h2>
                <p className="mt-2 text-sm leading-6 text-[var(--muted-foreground)]">
                  Prepared as a future analytics module that should use aggregated
                  historical inputs.
                </p>
              </CardContent>
            </Card>
          );
        })}
      </section>
      <div className="grid gap-3">
        {forecastingPreview.notes.map((note) => (
          <div
            className="rounded-lg border border-[color:var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--muted-foreground)]"
            key={note}
          >
            {note}
          </div>
        ))}
      </div>
    </div>
  );
}
