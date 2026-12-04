import { advancedAnalyticsRequest } from "@/services/server/analytics/advanced";
import { handleSalesRequest } from "@/services/server/salesHttp";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleSalesRequest(request, advancedAnalyticsRequest);
}
