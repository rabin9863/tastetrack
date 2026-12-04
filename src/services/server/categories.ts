import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { CATEGORIES_COLLECTION } from "@/constants/firestore";
import { authorizeCoreMutation, salesId, SalesRequestError } from "@/services/server/salesAccess";
import { runIdempotentTransaction } from "@/services/server/transactions";
import { boundedNumber, option, optionalText, recordStatuses, requiredText } from "@/utils/coreValidation";

export function saveCategory(db: Firestore, uid: string, body: unknown) {
  const input = body as { cafeId?: unknown; id?: unknown; action?: unknown; fields?: {
    name?: unknown; description?: unknown; sortOrder?: unknown; status?: unknown;
  } } | null;
  const cafeId = salesId(input?.cafeId);
  const id = salesId(input?.id);
  const action = input?.action;
  if (action !== "create" && action !== "edit" && action !== "status") throw new SalesRequestError("Choose a valid category action.");
  const fields = input?.fields;
  const status = option(typeof fields?.status === "string" ? fields.status : "", recordStatuses, "status");
  let details: { name: string; description: string | null; sortOrder: number } | null = null;
  if (action !== "status") {
    if (typeof fields?.name !== "string" || (fields.description != null && typeof fields.description !== "string")
      || typeof fields.sortOrder !== "number" || !Number.isInteger(fields.sortOrder)) {
      throw new SalesRequestError("Enter a category name and a whole number for sort order.");
    }
    details = {
      name: requiredText(fields.name, "a category name", 100),
      description: optionalText(fields.description, "a description", 500),
      sortOrder: boundedNumber(fields.sortOrder, "Sort order", 0, 9999),
    };
  }

  return runIdempotentTransaction(db, async (transaction) => {
    await authorizeCoreMutation(transaction, db, uid, cafeId, "menu:manage", "menu");
    const collection = db.collection(CATEGORIES_COLLECTION);
    const ref = collection.doc(id);
    const current = (await transaction.get(ref)).data();
    const values = { ...details, status };
    if (action === "create" && current) {
      if (current.cafeId === cafeId && Object.entries(values).every(([key, value]) => current[key] === value)) return { id };
      throw new SalesRequestError("This category identifier is already in use.", 409);
    }
    if (action !== "create" && current?.cafeId !== cafeId) throw new SalesRequestError("Category not found in this cafe.", 404);
    if (details && details.name !== current?.name) {
      const matches = await transaction.get(collection.where("cafeId", "==", cafeId).where("name", "==", details.name).limit(2));
      if (matches.docs.some((record) => record.id !== id)) {
        throw new SalesRequestError("This cafe already has a category with that name.", 409);
      }
    }
    const updatedAt = FieldValue.serverTimestamp();
    if (action === "create") transaction.create(ref, { ...values, cafeId, createdAt: updatedAt, updatedAt });
    else transaction.update(ref, { ...values, updatedAt });
    return { id };
  });
}
