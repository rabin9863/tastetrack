import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Profit analytics" />
      <EmptyState title="No profit analytics" description="Profitability will appear once cost and sales data become available." />
    </>
  );
}
