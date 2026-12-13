import { readAnalyticsPeriod } from "@/services/server/analytics/periods";
import { handleSalesRequest } from "@/services/server/salesHttp";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleSalesRequest(request, readAnalyticsPeriod);
}
