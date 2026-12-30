import { handleSalesRequest } from "@/services/server/salesHttp";
import { writeBranch } from "@/services/server/workspaceRecords";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleSalesRequest(request, writeBranch);
}
