import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Ambience analytics" />
      <EmptyState title="Ambience analytics is planned" description="Ambience reporting requires recorded venue feedback." />
    </>
  );
}
