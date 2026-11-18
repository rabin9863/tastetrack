import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Sales analytics" />
      <EmptyState title="No sales analytics" description="Sales analytics will appear once transaction data becomes available." />
    </>
  );
}
