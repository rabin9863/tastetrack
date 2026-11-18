import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Orders" />
      <EmptyState title="No recent orders" description="Cafe orders will appear here after your activity is recorded." />
    </>
  );
}
