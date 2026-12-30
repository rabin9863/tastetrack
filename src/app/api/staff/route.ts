import { handleSalesRequest } from "@/services/server/salesHttp";
import { writeStaffAccess } from "@/services/server/staffAccess";
import { writeStaffRecord } from "@/services/server/staffRecords";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleSalesRequest(request, (db, uid, body) =>
    (body as { operation?: unknown } | null)?.operation === "access" ? writeStaffAccess(db, uid, body) : writeStaffRecord(db, uid, body));
}
