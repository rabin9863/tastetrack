import { collection, documentId, getDocsFromServer, limit, orderBy, query, where } from "firebase/firestore";
import { CATEGORIES_COLLECTION } from "@/constants/firestore";
import { db } from "@/lib/firebase/config";
import { coreRecord, createCoreRecord, getCoreRecord, listCoreRecords, updateCoreRecord, type CoreCursor } from "@/services/coreFirestore";
import type { Category, RecordStatus } from "@/types/coreDomain";
import { boundedNumber, CoreValidationError, option, optionalText, recordStatuses, requiredText } from "@/utils/coreValidation";

export type CategoryInput = Pick<Category, "name" | "description" | "sortOrder" | "status">;

function validateCategory(input: CategoryInput) {
  const sortOrder = boundedNumber(input.sortOrder, "Sort order", 0, 9999);
  if (!Number.isInteger(sortOrder)) throw new CoreValidationError("Use a whole number for sort order.");
  return {
    name: requiredText(input.name, "a category name", 100),
    description: optionalText(input.description, "a description", 500),
    status: option(input.status, recordStatuses, "status"),
    sortOrder,
  };
}

export function createCategory(cafeId: string, input: CategoryInput) {
  return createCoreRecord(CATEGORIES_COLLECTION, cafeId, validateCategory(input));
}

export function updateCategory(cafeId: string, id: string, input: CategoryInput) {
  return updateCoreRecord(CATEGORIES_COLLECTION, cafeId, id, validateCategory(input));
}

export function setCategoryStatus(cafeId: string, id: string, status: RecordStatus) {
  return updateCoreRecord(CATEGORIES_COLLECTION, cafeId, id, { status: option(status, recordStatuses, "status") });
}

export function getCategory(cafeId: string, id: string) {
  return getCoreRecord<Category>(CATEGORIES_COLLECTION, cafeId, id);
}

export function listCategories(cafeId: string, cursor: CoreCursor | null = null) {
  return listCoreRecords<Category>(CATEGORIES_COLLECTION, cafeId, cursor, [orderBy("sortOrder")]);
}

export async function readMenuCategories(cafeId: string, ids: readonly string[]) {
  const categoryIds = [...new Set(ids)];
  if (!categoryIds.length) return [];
  const records = await getDocsFromServer(query(
    collection(db, CATEGORIES_COLLECTION), where("cafeId", "==", cafeId),
    where(documentId(), "in", categoryIds), limit(categoryIds.length),
  ));
  return records.docs.map(coreRecord<Category>);
}
