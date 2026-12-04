import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function SuperAdminImportsPage() {
  return (
    <>
      <PageHeader title="Data Imports" eyebrow="Super Admin" />
      <EmptyState title="Platform-wide import monitoring is unavailable"
        description="Cafe owners and admins can review import jobs from Data Import in their own workspace." />
    </>
  );
}
