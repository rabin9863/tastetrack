import { randomUUID } from "node:crypto";
import { initializeApp as initializeAdminApp, deleteApp as deleteAdminApp } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { getFirestore as getAdminFirestore } from "firebase-admin/firestore";
import { initializeApp, deleteApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, terminate } from "firebase/firestore";

export function importFixture() {
  const projectId = "demo-tastetrack";
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const storeHost = process.env.FIRESTORE_EMULATOR_HOST;
  const origin = new URL(process.env.PLAYWRIGHT_BASE_URL ?? process.env.TABLE_TEST_ORIGIN ?? "http://127.0.0.1:3012");
  if (!/^127[.]0[.]0[.]1:\d+$/.test(authHost ?? "") || !/^127[.]0[.]0[.]1:\d+$/.test(storeHost ?? "")
    || origin.hostname !== "127.0.0.1" || origin.protocol !== "http:") {
    throw new Error("Use the local Next.js app and demo-tastetrack Firebase emulators.");
  }
  const prefix = `migration-${randomUUID().slice(0, 8)}`;
  const app = initializeAdminApp({ projectId }, prefix);
  const adminAuth = getAdminAuth(app);
  const db = getAdminFirestore(app);
  const ids = Object.fromEntries(["cafe", "back", "main", "annex", "outside", "latte", "customer", "staff", "milk"]
    .map((key) => [key, `${prefix}-${key}`]));
  const accounts = {};
  const password = "Synthetic-Migration-30!";
  const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kathmandu" }).format(new Date(Date.now() - 86_400_000));
  const [y, m, d] = date.split("-");
  const slashDate = [y, m, d].join("/");
  const scope = { cafeId: ids.cafe, branchId: ids.main };
  const key = (...parts) => parts.map((part) => part == null ? "-" : `${part.length}:${part}`).join("|");
  const aggregate = (collection, branchId, ...dimensions) => db.collection(collection).doc(key(ids.cafe, branchId, ...dimensions));
  const stock = db.doc(`cafes/${ids.cafe}/branchInventory/${ids.main}/items/${ids.milk}`);

  async function setup(roles = ["owner", "admin", "staff", "outsider"]) {
    const now = new Date();
    await Promise.all(roles.map(async (role) => {
      const cafeId = role === "outsider" ? ids.outside : ids.cafe;
      const branchIds = role === "outsider" ? [ids.outside] : [ids.main, ids.annex];
      const email = `${prefix}-${role}@example.invalid`;
      const displayName = `Import ${role}`;
      const { uid } = await adminAuth.createUser({ email, password, displayName });
      await Promise.all([
        db.doc(`users/${uid}`).set({ uid, email, displayName, status: "active", createdAt: now, updatedAt: now }),
        db.doc(`cafeMemberships/${cafeId}__${uid}`).set({ cafeId, userId: uid, role: `cafe_${role === "outsider" ? "owner" : role}`,
          status: "active", branchIds }),
      ]);
      const client = initializeApp({ apiKey: "demo-api-key", projectId }, `${prefix}-${role}`);
      const auth = getAuth(client);
      connectAuthEmulator(auth, `http://${authHost}`, { disableWarnings: true });
      const firestore = getFirestore(client);
      const [host, port] = storeHost.split(":");
      connectFirestoreEmulator(firestore, host, Number(port));
      const { user } = await signInWithEmailAndPassword(auth, email, password);
      accounts[role] = { uid, user, client, firestore, email };
    }));
    const batch = db.batch();
    batch.set(db.doc(`cafes/${ids.cafe}`), { name: "Migration Cafe", status: "active", ownerUserId: accounts.owner.uid });
    batch.set(db.doc(`subscriptions/${ids.cafe}`), { cafeId: ids.cafe, planId: "growth", status: "active", startDate: now });
    if (accounts.outsider) {
      batch.set(db.doc(`cafes/${ids.outside}`), { name: "Outside Cafe", status: "active", ownerUserId: accounts.outsider.uid });
      batch.set(db.doc(`subscriptions/${ids.outside}`), { cafeId: ids.outside, planId: "starter", status: "active", startDate: now });
    }
    for (const [branchId, cafeId, name] of [[ids.main, ids.cafe, "Main"], [ids.annex, ids.cafe, "Annex"], [ids.outside, ids.outside, "Outside"]]) {
      batch.set(db.doc(`branches/${branchId}`), { cafeId, name, status: "active", isPrimary: branchId !== ids.annex, createdAt: now, updatedAt: now });
    }
    batch.set(db.doc(`menuItems/${ids.latte}`), { cafeId: ids.cafe, name: "Latte", sku: "LAT-1", categoryId: "drinks", sellingPriceNpr: 600,
      estimatedCostNpr: 70, status: "active", trackInventory: true });
    batch.set(db.doc(`customers/${ids.customer}`), { cafeId: ids.cafe, name: "Existing Customer", phoneNumber: "+9779812345678",
      status: "active", totalVisits: 1, totalOrders: 1, totalSpentNpr: 500, firstVisitAt: now, lastVisitAt: now });
    batch.set(db.doc(`staffProfiles/${ids.staff}`), { cafeId: ids.cafe, displayName: "Staff Member",
      branchIds: [ids.main], employmentStatus: "active" });
    batch.set(db.doc(`inventoryItems/${ids.milk}`), { cafeId: ids.cafe, name: "Milk", sku: "MI-1", unit: "ml", status: "active" });
    batch.set(stock, { ...scope, inventoryItemId: ids.milk, currentQuantityMilli: 90000, lastTransactionId: "old" });
    return batch.commit();
  }

  async function close() {
    await Promise.all(Object.values(accounts).map(async ({ client, firestore }) => {
      await terminate(firestore);
      await deleteApp(client);
    }));
    await db.terminate();
    await deleteAdminApp(app);
  }

  async function request(path, { who = "owner", body, mime = "application/json" } = {}) {
    const token = await accounts[who].user.getIdToken();
    const response = await fetch(new URL(path, origin), { method: body === undefined ? "GET" : "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": mime },
      body: typeof body === "string" ? body : body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  }
  function upload(type, csv, { who = "owner", cafeId = ids.cafe, branchId = ids.main, fileName = "migration.csv", mime = "text/csv" } = {}) {
    const query = new URLSearchParams({ action: "upload", type, cafeId, branchId, fileName });
    return request(`/api/imports?${query}`, { who, body: csv, mime });
  }
  function action(job, action, extra = {}, who = "owner") {
    return request("/api/imports", { who, body: { cafeId: ids.cafe, jobId: job.id, action, ...extra } });
  }

  return { db, adminAuth, ids, accounts, setup, close, request, upload, action, scope, stock, date, slashDate, day: d, month: m, year: y, aggregate, password };
}
