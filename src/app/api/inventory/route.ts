import { writeInventory } from "@/services/server/inventoryWrites";
import { handleSalesRequest } from "@/services/server/salesHttp";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleSalesRequest(request, writeInventory);
}
