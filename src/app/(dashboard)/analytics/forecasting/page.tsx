import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function WorkspacePage() {
  return (
    <>
      <PageHeader title="Forecasting" />
      <EmptyState title="Forecasting is planned" description="Forecasts require an established sales history and a forecasting pipeline." />
    </>
  );
}
