import { expect, test } from "@playwright/test";
import { Firestore, type DocumentReference, type Query } from "firebase-admin/firestore";
import indexManifest from "../../firestore.indexes.json";
import { advancedAnalyticsRequest } from "../../src/services/server/analytics/advanced";

test("Menu Engineering explicitly orders daily totals to use the existing Firestore index", async () => {
  const firestore = new Firestore({ projectId: "demo-tastetrack" });
  const uid = "owner";
  const cafeId = "cafe";
  const branchId = "main";
  const dateInNepal = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kathmandu" });
  const now = Date.now();
  const from = dateInNepal.format(now - 2 * 86_400_000);
  const through = dateInNepal.format(now);
  const query = (collection: string) => firestore.collection(collection)
    .where("cafeId", "==", cafeId)
    .where("branchId", "==", branchId)
    .where("businessDate", ">=", from)
    .where("businessDate", "<=", through);
  const expectedDailyQuery = query("analyticsDaily").orderBy("businessDate", "desc")
    .select("businessDate", "itemQuantity");
  const expectedProductQuery = query("analyticsProductDays").orderBy("businessDate").limit(6_001);
  const queries: Query[] = [];
  const documents: Record<string, Record<string, unknown>> = {
    [`users/${uid}`]: { status: "active" },
    [`cafeMemberships/${cafeId}__${uid}`]: { status: "active", userId: uid, cafeId, role: "cafe_owner" },
    [`cafes/${cafeId}`]: { status: "active" },
    [`branches/${branchId}`]: { cafeId },
    [`subscriptions/${cafeId}`]: { cafeId, status: "active", planId: "pro" },
  };
  const transaction = {
    getAll: async (...refs: DocumentReference[]) => refs.map(({ path }) => ({
      data: () => documents[path], get: (field: string) => documents[path]?.[field],
    })),
    get: async (actual: Query) => {
      queries.push(actual);
      return { docs: [], size: 0 };
    },
  };
  const db = {
    collection: (name: string) => firestore.collection(name),
    runTransaction: <T>(read: (current: typeof transaction) => Promise<T>) => read(transaction),
  };

  await advancedAnalyticsRequest(db as unknown as Firestore, uid, { cafeId, branchId, kind: "menu", from, through });

  expect(queries).toHaveLength(2);
  expect(queries.some((actual) => actual.isEqual(expectedDailyQuery))).toBe(true);
  expect(queries.some((actual) => actual.isEqual(expectedProductQuery))).toBe(true);
  expect(indexManifest.indexes).toContainEqual({
    collectionGroup: "analyticsDaily",
    queryScope: "COLLECTION",
    fields: [
      { fieldPath: "cafeId", order: "ASCENDING" },
      { fieldPath: "branchId", order: "ASCENDING" },
      { fieldPath: "businessDate", order: "DESCENDING" },
    ],
  });
});
