import { readBusinessPerformance } from "@/services/server/analytics/performance";
import { handleSalesRequest } from "@/services/server/salesHttp";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleSalesRequest(request, readBusinessPerformance);
}
