import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Products analytics" />
      <EmptyState title="No product analytics" description="Product performance will appear once sales data becomes available." />
    </>
  );
}
