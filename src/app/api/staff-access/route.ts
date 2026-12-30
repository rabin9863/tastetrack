import { handleSalesRequest } from "@/services/server/salesHttp";
import { staffInvitationRequest } from "@/services/server/staffAccess";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleSalesRequest(request, staffInvitationRequest);
}
