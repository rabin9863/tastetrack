import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Reviews analytics" />
      <EmptyState title="No reviews yet" description="Review analytics will appear after customer feedback is recorded." />
    </>
  );
}
