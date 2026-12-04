import { remediationRequest } from "@/services/server/customerRemediation";
import { handleSalesRequest } from "@/services/server/salesHttp";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleSalesRequest(request, remediationRequest);
}
