import { DataTable } from "@/components/analytics/DataTable";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";
import { cafeRows } from "@/data/mock/superAdmin";

export default function SuperAdminCafesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Demo table for cafe onboarding, tenant status and plan visibility."
        eyebrow="Super Admin"
        title="Cafes"
      />
      <DemoBanner />
      <DataTable
        columns={["Cafe", "Location", "Plan", "Status"]}
        description="Platform cafe management is prepared visually. No tenant records are created."
        rows={cafeRows}
        title="Cafe Directory Preview"
      />
    </div>
  );
}
