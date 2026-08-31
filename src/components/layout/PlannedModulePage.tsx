import { CheckCircle2 } from "lucide-react";
import { modulePages, type ModulePageKey } from "@/data/mock/modules";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";

interface PlannedModulePageProps {
  moduleKey: ModulePageKey;
}

export function PlannedModulePage({ moduleKey }: PlannedModulePageProps) {
  const content = modulePages[moduleKey];

  return (
    <div className="space-y-6">
      <PageHeader
        description={content.description}
        eyebrow={content.eyebrow}
        title={content.title}
      />
      <DemoBanner />
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle>Module Foundation</CardTitle>
              <CardDescription>
                This route is ready for implementation in a later module milestone.
              </CardDescription>
            </div>
            <Badge variant="success">{content.plannedFor}</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-3">
            {content.notes.map((note) => (
              <div
                className="flex min-h-20 items-start gap-3 rounded-lg border border-[color:var(--border)] bg-[var(--surface-muted)] p-4"
                key={note}
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 flex-none text-[var(--primary)]" />
                <p className="text-sm leading-6 text-[var(--muted-foreground)]">{note}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function createPlannedModulePage(moduleKey: ModulePageKey) {
  return function PlannedRoutePage() {
    return <PlannedModulePage moduleKey={moduleKey} />;
  };
}
