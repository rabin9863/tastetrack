import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Forecasting" />
      <EmptyState title="No forecasts yet" description="Forecasts require enough historical activity and a forecasting pipeline." />
    </>
  );
}
