import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Spending" />
      <EmptyState title="No spending history" description="Your spending history will appear after transactions are recorded." />
    </>
  );
}
