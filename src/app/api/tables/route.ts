import { handleSalesRequest } from "@/services/server/salesHttp";
import { manageTable } from "@/services/server/tableService";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleSalesRequest(request, manageTable);
}
