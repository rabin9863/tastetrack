import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Bills" />
      <EmptyState title="No bills yet" description="Bills from connected cafes will appear here after your visits." />
    </>
  );
}
