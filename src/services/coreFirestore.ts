import {
  addDoc, collection, doc, documentId, getDocsFromServer, limit, query, serverTimestamp,
  startAfter, updateDoc, where, type DocumentData, type QueryConstraint, type QueryDocumentSnapshot,
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";

export const CORE_PAGE_SIZE = 20;
export type CoreCursor = QueryDocumentSnapshot<DocumentData>;
export interface CorePage<T> {
  rows: T[];
  next: CoreCursor | null;
}

export function coreRecord<T extends { id: string }>(snapshot: CoreCursor) {
  return { ...snapshot.data(), id: snapshot.id } as T;
}

export async function listCoreRecords<T extends { id: string }>(
  name: string, cafeId: string, cursor: CoreCursor | null, constraints: readonly QueryConstraint[],
): Promise<CorePage<T>> {
  const snapshot = await getDocsFromServer(query(
    collection(db, name), where("cafeId", "==", cafeId), ...constraints,
    ...(cursor ? [startAfter(cursor)] : []), limit(CORE_PAGE_SIZE + 1),
  ));
  const page = snapshot.docs.slice(0, CORE_PAGE_SIZE);
  return { rows: page.map(coreRecord<T>), next: snapshot.size > CORE_PAGE_SIZE ? page[CORE_PAGE_SIZE - 1] : null };
}

export async function getCoreRecord<T extends { id: string }>(name: string, cafeId: string, id: string) {
  const result = await getDocsFromServer(query(
    collection(db, name), where("cafeId", "==", cafeId), where(documentId(), "==", id), limit(1),
  ));
  return result.empty ? null : coreRecord<T>(result.docs[0]);
}

export function createCoreRecord(name: string, cafeId: string, fields: object) {
  return addDoc(collection(db, name), { ...fields, cafeId, ...coreTimestamps() });
}

export function updateCoreRecord(name: string, cafeId: string, id: string, fields: object) {
  return updateDoc(doc(db, name, id), { ...fields, cafeId, updatedAt: serverTimestamp() });
}

export function coreTimestamps() {
  return { createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
}
