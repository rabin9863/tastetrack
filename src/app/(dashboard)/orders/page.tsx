import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Orders" />
      <EmptyState title="No orders yet" description="Orders will appear once transactions are recorded." />
    </>
  );
}
