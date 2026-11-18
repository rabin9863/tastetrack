import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Staff analytics" />
      <EmptyState title="No staff analytics" description="Staff activity will appear when operations data becomes available." />
    </>
  );
}
