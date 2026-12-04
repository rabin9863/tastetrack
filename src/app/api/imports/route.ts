import { importAction, readImports, uploadImport } from "@/services/server/imports/jobs";
import { handleAuthorizedRequest, handleSalesRequest } from "@/services/server/salesHttp";

export const runtime = "nodejs";
export const maxDuration = 60;

export function GET(request: Request) {
  return handleAuthorizedRequest(request, readImports);
}

export function POST(request: Request) {
  return new URL(request.url).searchParams.get("action") === "upload"
    ? handleAuthorizedRequest(request, uploadImport)
    : handleSalesRequest(request, importAction);
}
