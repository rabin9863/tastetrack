import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Reviews analytics" />
      <EmptyState title="Review analytics is planned" description="Review reporting requires a connected customer-feedback source." />
    </>
  );
}
