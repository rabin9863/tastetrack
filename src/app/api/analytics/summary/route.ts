import { readAnalyticsSummary } from "@/services/server/analytics/summary";
import { handleSalesRequest } from "@/services/server/salesHttp";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleSalesRequest(request, readAnalyticsSummary);
}
