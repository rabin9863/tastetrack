import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Customers analytics" />
      <EmptyState title="No customer analytics" description="Customer insights will appear after customer activity is recorded." />
    </>
  );
}
