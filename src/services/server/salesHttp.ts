import type { Firestore } from "firebase-admin/firestore";
import type { DecodedIdToken } from "firebase-admin/auth";
import { salesAdmin } from "@/services/server/firebaseAdmin";
import { SalesRequestError } from "@/services/server/salesAccess";
import { CoreValidationError } from "@/utils/coreValidation";

const rejectedTokens = new Set([
  "auth/argument-error", "auth/invalid-argument", "auth/id-token-expired", "auth/id-token-revoked",
  "auth/invalid-id-token", "auth/user-disabled", "auth/user-not-found",
]);

export async function handleAuthorizedRequest<T>(
  request: Request, operation: (db: Firestore, uid: string, request: Request, identity: DecodedIdToken) => Promise<T>,
) {
  try {
    const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) throw new SalesRequestError("Sign in to continue.", 401);
    const { auth, firestore } = salesAdmin();
    const actor = await auth.verifyIdToken(token, true).catch((error: unknown) => {
      if (!error || typeof error !== "object" || !("code" in error) || !rejectedTokens.has(String(error.code))) throw error;
      throw new SalesRequestError("Your sign-in has expired. Sign in again and retry.", 401);
    });
    return Response.json(await operation(firestore, actor.uid, request, actor), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof SalesRequestError) return Response.json({ message: error.message }, { status: error.status });
    if (error instanceof CoreValidationError) return Response.json({ message: error.message }, { status: 400 });
    console.error("TasteTrack authenticated service", error);
    return Response.json({ message: "The change could not be confirmed. Retry the same action to check its result." }, { status: 503 });
  }
}

export function handleSalesRequest<T>(
  request: Request, operation: (db: Firestore, uid: string, body: unknown, identity: DecodedIdToken) => Promise<T>,
) {
  return handleAuthorizedRequest(request, async (db, uid, _request, identity) => {
    const body: unknown = await request.json().catch(() => {
      throw new SalesRequestError("The request could not be read.");
    });
    return operation(db, uid, body, identity);
  });
}
