import { handleSalesRequest } from "@/services/server/salesHttp";
import { cancelOrder } from "@/services/server/salesService";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleSalesRequest(request, cancelOrder);
}
