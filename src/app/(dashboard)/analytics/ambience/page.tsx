import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Ambience analytics" />
      <EmptyState title="No ambience analytics" description="Ambience insights will appear after feedback is recorded." />
    </>
  );
}
