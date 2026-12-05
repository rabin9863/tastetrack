import { platformUserRequest } from "@/services/server/platformUsers";
import { handleSalesRequest } from "@/services/server/salesHttp";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleSalesRequest(request, platformUserRequest);
}
