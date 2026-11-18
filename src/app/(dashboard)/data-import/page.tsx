import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Data import" />
      <EmptyState title="No imports" description="Import history will appear here when data imports are available." />
    </>
  );
}
