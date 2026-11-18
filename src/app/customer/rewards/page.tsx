import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Rewards" />
      <EmptyState title="No rewards yet" description="Rewards will appear after a cafe offers a rewards programme and records your visits." />
    </>
  );
}
