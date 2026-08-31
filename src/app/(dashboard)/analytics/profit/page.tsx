import { AnalyticsPage } from "@/components/layout/AnalyticsPage";
import { analyticsPages } from "@/data/mock/analytics";

export default function ProfitAnalyticsPage() {
  return <AnalyticsPage data={analyticsPages.profit} />;
}
