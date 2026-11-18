import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Customers" />
      <EmptyState title="No customers yet" description="Customer records and insights will appear after customer activity is recorded." />
    </>
  );
}
