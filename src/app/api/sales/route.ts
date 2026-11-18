import { handleSalesRequest } from "@/services/server/salesHttp";
import { checkout, parseCheckout } from "@/services/server/salesService";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleSalesRequest(request, (db, uid, body) => checkout(db, uid, parseCheckout(body)));
}
