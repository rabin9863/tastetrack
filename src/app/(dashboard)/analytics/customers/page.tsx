import { AnalyticsPage } from "@/components/layout/AnalyticsPage";
import { analyticsPages } from "@/data/mock/analytics";

export default function CustomerAnalyticsPage() {
  return <AnalyticsPage data={analyticsPages.customers} />;
}
