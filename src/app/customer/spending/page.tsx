import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Spending" />
      <EmptyState title="Spending analytics is planned" description="Customer spending reports require a connected transaction history." />
    </>
  );
}
