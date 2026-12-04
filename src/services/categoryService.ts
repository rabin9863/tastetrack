import { collection, documentId, getDocsFromServer, limit, orderBy, query, where } from "firebase/firestore";
import { CATEGORIES_COLLECTION } from "@/constants/firestore";
import { db } from "@/lib/firebase/config";
import { coreRecord, getCoreRecord, listCoreRecords, type CoreCursor } from "@/services/coreFirestore";
import { submitCoreMutation } from "@/services/coreMutations";
import type { Category, RecordStatus } from "@/types/coreDomain";

export type CategoryInput = Pick<Category, "name" | "description" | "sortOrder" | "status">;

export function submitCategory(uid: string, cafeId: string, id: string, change:
  { action: "create" | "edit"; fields: CategoryInput } | { action: "status"; fields: { status: RecordStatus } },
) {
  return submitCoreMutation<{ id: string }>(uid, "/api/menu/category", { cafeId, id, ...change });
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
