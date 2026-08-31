import { BreakdownList } from "@/components/analytics/BreakdownList";
import { AnalyticsPage } from "@/components/layout/AnalyticsPage";
import { analyticsPages } from "@/data/mock/analytics";
import { ownerSalesByHour } from "@/data/mock/dashboard";

export default function SalesAnalyticsPage() {
  return (
    <AnalyticsPage data={analyticsPages.sales}>
      <BreakdownList
        description="Demo distribution for busy-hour analysis."
        items={ownerSalesByHour}
        title="Sales by Hour"
      />
    </AnalyticsPage>
  );
}
