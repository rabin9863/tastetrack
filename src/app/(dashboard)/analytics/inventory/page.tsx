import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Inventory analytics" />
      <EmptyState title="No inventory analytics" description="Inventory insights will appear after inventory activity is recorded." />
    </>
  );
}
