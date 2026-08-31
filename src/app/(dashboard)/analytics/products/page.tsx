import { AnalyticsPage } from "@/components/layout/AnalyticsPage";
import { analyticsPages } from "@/data/mock/analytics";

export default function ProductAnalyticsPage() {
  return <AnalyticsPage data={analyticsPages.products} />;
}
