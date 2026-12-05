import { readExpenseLedgerSummary } from "@/services/server/analytics/expenseLedger";
import { handleSalesRequest } from "@/services/server/salesHttp";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleSalesRequest(request, readExpenseLedgerSummary);
}
