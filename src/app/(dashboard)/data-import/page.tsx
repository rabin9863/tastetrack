import { ArrowRight, FileSpreadsheet, UploadCloud } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";
import { importDataTypes, importSteps, importWorkflowNote } from "@/data/mock/dataImport";

export default function DataImportPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        description="A planned interface for structured historical data migration with administrator assistance."
        eyebrow="Data Import"
        title="Bring your cafe history into TasteTrack"
      />
      <DemoBanner />
      <Card className="border-amber-200 bg-[var(--warning-soft)]">
        <CardContent className="p-5">
          <Badge variant="warning">Backend processing under development</Badge>
          <p className="mt-3 text-sm leading-6 text-[var(--muted-foreground)]">
            {importWorkflowNote}
          </p>
        </CardContent>
      </Card>
      <section className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Select Data Type</CardTitle>
            <CardDescription>Planned import categories for future milestones.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {importDataTypes.map((type) => (
              <button
                className="flex items-center gap-3 rounded-lg border border-[color:var(--border)] bg-[var(--surface)] p-4 text-left text-sm font-medium text-[var(--foreground)] hover:border-red-200 hover:bg-[var(--primary-soft)]"
                key={type}
                type="button"
              >
                <FileSpreadsheet className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                {type}
              </button>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Structured Import Workflow</CardTitle>
            <CardDescription>
              The workflow is prepared visually but does not upload or process files yet.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border border-dashed border-[color:var(--border)] bg-[var(--surface-muted)] p-8 text-center">
              <UploadCloud className="mx-auto h-10 w-10 text-[var(--primary)]" aria-hidden="true" />
              <p className="mt-4 text-sm font-semibold text-[var(--foreground)]">
                Upload area placeholder
              </p>
              <p className="mt-2 text-sm leading-6 text-[var(--muted-foreground)]">
                File selection and CSV processing will be implemented later.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              {importSteps.map((step, index) => (
                <div className="flex items-center gap-2" key={step}>
                  <span className="rounded-md border border-[color:var(--border)] bg-white px-3 py-2 text-sm font-medium text-[var(--foreground)]">
                    {step}
                  </span>
                  {index < importSteps.length - 1 ? (
                    <ArrowRight
                      className="h-4 w-4 text-[var(--muted-foreground)]"
                      aria-hidden="true"
                    />
                  ) : null}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
