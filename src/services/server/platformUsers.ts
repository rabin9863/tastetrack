import { FieldPath, FieldValue, type Firestore, type Transaction } from "firebase-admin/firestore";
import { PLATFORM_USERS_COLLECTION, USERS_COLLECTION } from "@/constants/firestore";
import { SalesRequestError } from "@/services/server/salesAccess";
import type { PlatformUserPage, PlatformUserRow } from "@/types/platformUsers";

const pageSize = 20;

function uidValue(value: unknown) {
  if (typeof value !== "string" || !value.length || value.length > 128 || /[\/\p{Cc}]/u.test(value) || value === "." || value === "..") {
    throw new SalesRequestError("Enter a valid user ID.");
  }
  return value;
}

async function authorize(transaction: Transaction, db: Firestore, uid: string) {
  const [profile, grant] = await transaction.getAll(db.collection(USERS_COLLECTION).doc(uid), db.collection(PLATFORM_USERS_COLLECTION).doc(uid));
  if (profile.get("status") !== "active" || grant.get("status") !== "active" || grant.get("role") !== "super_admin") {
    throw new SalesRequestError("Platform administration access is required.", 403);
  }
}

function publicProfile(profile: FirebaseFirestore.DocumentSnapshot, manageable: boolean): PlatformUserRow {
  return { uid: profile.id, displayName: profile.get("displayName"), email: profile.get("email") ?? null, status: profile.get("status"), manageable };
}

export async function platformUserRequest(db: Firestore, uid: string, body: unknown): Promise<PlatformUserPage | { updated: true }> {
  const input = body as { action?: unknown; email?: unknown; after?: unknown; status?: unknown; uid?: unknown } | null;
  const status = input?.status;
  if (status != null && status !== "active" && status !== "disabled") throw new SalesRequestError("Choose a supported account status.");
  const users = db.collection(USERS_COLLECTION);
  if (input?.action === "status") {
    if (!status) throw new SalesRequestError("Choose an account status.");
    const target = uidValue(input.uid);
    return db.runTransaction(async (transaction) => {
      await authorize(transaction, db, uid);
      const [profile, grant] = await transaction.getAll(users.doc(target), db.collection(PLATFORM_USERS_COLLECTION).doc(target));
      if (!profile.exists) throw new SalesRequestError("The user profile was not found.", 404);
      if (target === uid || grant.exists) throw new SalesRequestError("Platform administrator profiles are managed separately.", 403);
      if (profile.get("status") !== status) transaction.update(profile.ref, { status, updatedAt: FieldValue.serverTimestamp() });
      return { updated: true };
    });
  }
  if (input?.action !== "list") throw new SalesRequestError("Choose a supported user management action.");
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  if (email.length > 254) throw new SalesRequestError("Enter an email address of up to 254 characters.");
  const after = input.after == null ? null : uidValue(input.after);
  return db.runTransaction(async (transaction) => {
    await authorize(transaction, db, uid);
    let query = users.select("displayName", "email", "status").orderBy(FieldPath.documentId()).limit(pageSize + 1);
    if (email) query = query.where("email", "==", email);
    if (status) query = query.where("status", "==", status);
    if (after) query = query.startAfter(after);
    const result = await transaction.get(query);
    const page = result.docs.slice(0, pageSize);
    const grants = page.length ? await transaction.getAll(...page.map(({ id }) => db.collection(PLATFORM_USERS_COLLECTION).doc(id))) : [];
    return { rows: page.map((profile, index) => publicProfile(profile, profile.id !== uid && !grants[index].exists)),
      next: result.size > pageSize ? page.at(-1)!.id : null };
  }, { readOnly: true });
}
