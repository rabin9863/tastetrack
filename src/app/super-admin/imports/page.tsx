import { DataTable } from "@/components/analytics/DataTable";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";
import { importRows } from "@/data/mock/superAdmin";

export default function SuperAdminImportsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Demo view for future historical import monitoring and administrator assistance."
        eyebrow="Super Admin"
        title="Data Imports"
      />
      <DemoBanner />
      <DataTable
        columns={["Cafe", "Data Type", "Stage", "Note"]}
        description="No CSV backend or processing job is implemented in this milestone."
        rows={importRows}
        title="Import Queue Preview"
      />
    </div>
  );
}
