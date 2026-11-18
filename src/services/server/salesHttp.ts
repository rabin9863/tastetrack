import type { Firestore } from "firebase-admin/firestore";
import { salesAdmin } from "@/services/server/firebaseAdmin";
import { SalesRequestError } from "@/services/server/salesAccess";
import { CoreValidationError } from "@/utils/coreValidation";

const rejectedTokens = new Set([
  "auth/argument-error", "auth/invalid-argument", "auth/id-token-expired", "auth/id-token-revoked",
  "auth/invalid-id-token", "auth/user-disabled", "auth/user-not-found",
]);

export async function handleSalesRequest<T>(
  request: Request, operation: (db: Firestore, uid: string, body: unknown) => Promise<T>,
) {
  try {
    const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) throw new SalesRequestError("Sign in to continue.", 401);
    const { auth, firestore } = salesAdmin();
    const actor = await auth.verifyIdToken(token, true).catch((error: unknown) => {
      if (!error || typeof error !== "object" || !("code" in error) || !rejectedTokens.has(String(error.code))) throw error;
      throw new SalesRequestError("Your sign-in has expired. Sign in again and retry.", 401);
    });
    const body: unknown = await request.json().catch(() => {
      throw new SalesRequestError("The sales request could not be read.");
    });
    return Response.json(await operation(firestore, actor.uid, body));
  } catch (error) {
    if (error instanceof SalesRequestError) return Response.json({ message: error.message }, { status: error.status });
    if (error instanceof CoreValidationError) return Response.json({ message: error.message }, { status: 400 });
    console.error("TasteTrack sales transaction", error);
    return Response.json({ message: "The transaction could not be confirmed. Retry this checkout before starting a new order." }, { status: 503 });
  }
}
