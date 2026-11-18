import { saveOpenOrder } from "@/services/server/openOrders";
import { handleSalesRequest } from "@/services/server/salesHttp";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleSalesRequest(request, saveOpenOrder);
}
