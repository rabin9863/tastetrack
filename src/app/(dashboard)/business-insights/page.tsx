import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Business insights" />
      <EmptyState title="No business insights yet" description="Insights will appear after transaction and customer activity is recorded." />
    </>
  );
}
