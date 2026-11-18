import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { deleteApp as deleteAdminApp, initializeApp as initializeAdminApp } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { getFirestore as getAdminFirestore } from "firebase-admin/firestore";
import { deleteApp, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from "firebase/auth";
import {
  collection, connectFirestoreEmulator, doc, getDocFromServer, getDocsFromServer, getFirestore,
  limit, orderBy, query, setDoc, terminate, where,
} from "firebase/firestore";

const projectId = "demo-tastetrack";
const origin = new URL(process.env.TABLE_TEST_ORIGIN ?? "http://127.0.0.1:3012");
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
if (!/^127[.]0[.]0[.]1:\d+$/.test(authHost ?? "") || !/^127[.]0[.]0[.]1:\d+$/.test(firestoreHost ?? "")
  || origin.protocol !== "http:" || origin.hostname !== "127.0.0.1") {
  throw new Error("Use localhost Firebase Auth, Firestore, and a Next.js server configured for demo-tastetrack.");
}

const app = initializeAdminApp({ projectId });
const db = getAdminFirestore(app);
const prefix = `analytics-test-${randomUUID().slice(0, 8)}-`;
const ids = Object.fromEntries(["cafe", "branch", "other", "latte", "cake", "milk", "customer", "staff", "table"]
  .map((name) => [name, prefix + name]));
const scope = { cafeId: ids.cafe, branchId: ids.branch };
const accounts = {};
const password = "Analytics-Fixture-8!";
const inventory = { ...scope, inventoryItemId: ids.milk };
const stock = db.doc(`cafes/${ids.cafe}/branchInventory/${ids.branch}/items/${ids.milk}`);
const idKey = (...parts) => parts.map((part) => part == null ? "-" : `${part.length}:${part}`).join("|");
const record = (name, ...parts) => db.collection(name).doc(idKey(ids.cafe, ...parts));

async function provision(name, cafeId, role, branchId) {
  const email = `${prefix}${name}@example.invalid`;
  const { uid } = await getAdminAuth(app).createUser({ email, password, displayName: name });
  await db.doc(`users/${uid}`).set({ uid, email, displayName: name, status: "active" });
  await db.doc(`cafeMemberships/${cafeId}__${uid}`).set({ cafeId, userId: uid, role, status: "active", branchIds: [branchId] });
  const client = initializeApp({ apiKey: "demo-api-key", projectId }, uid);
  const auth = getAuth(client);
  connectAuthEmulator(auth, `http://${authHost}`, { disableWarnings: true });
  const firestore = getFirestore(client);
  const [host, port] = firestoreHost.split(":");
  connectFirestoreEmulator(firestore, host, Number(port));
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  return { uid, user, client, firestore };
}

async function send(name, path, value) {
  const token = await accounts[name].user.getIdToken();
  const response = await fetch(new URL(path, origin), {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
  return { status: response.status, data: await response.json() };
}

async function ok(request) {
  const { status, data } = await request;
  assert.equal(status, 200, JSON.stringify(data));
  return data;
}

function fields(document, values) {
  assert.ok(document.exists, document.ref.path);
  for (const [field, expected] of Object.entries(values)) assert.equal(document.get(field), expected, field);
}

before(async () => {
  const [owner, staff, outsider, admin] = await Promise.all([
    provision("owner", ids.cafe, "cafe_owner", ids.branch),
    provision("staff", ids.cafe, "cafe_staff", ids.branch),
    provision("outsider", ids.other, "cafe_owner", ids.other),
    provision("admin", ids.cafe, "cafe_admin", ids.branch),
  ]);
  Object.assign(accounts, { owner, staff, outsider, admin });
  const batch = db.batch();
  for (const [cafeId, branchId, profile] of [[ids.cafe, ids.branch, owner], [ids.other, ids.other, outsider]]) {
    batch.set(db.doc(`cafes/${cafeId}`), { name: "Analytics test cafe", status: "active", ownerUserId: profile.uid });
    batch.set(db.doc(`branches/${branchId}`), { name: "Main", status: "active", cafeId });
    batch.set(db.doc(`subscriptions/${cafeId}`), { cafeId, planId: "growth", status: "active" });
  }
  batch.set(db.doc(`staffProfiles/${ids.staff}`), { cafeId: ids.cafe, userId: staff.uid, employmentStatus: "active", displayName: "Cashier" });
  batch.set(db.doc(`customers/${ids.customer}`), {
    cafeId: ids.cafe, name: "Customer", status: "active", totalVisits: 0, totalOrders: 0, totalSpentNpr: 0, averageOrderValueNpr: 0,
  });
  batch.set(db.doc(`menuItems/${ids.latte}`), {
    cafeId: ids.cafe, name: "Latte", categoryId: "drinks", sellingPriceNpr: 120.25, estimatedCostNpr: 40.25, status: "active", trackInventory: true,
  });
  batch.set(db.doc(`menuItems/${ids.cake}`), {
    cafeId: ids.cafe, name: "Cake", categoryId: "snacks", sellingPriceNpr: 39.25, status: "active", trackInventory: false,
  });
  batch.set(db.doc(`inventoryItems/${ids.milk}`), { cafeId: ids.cafe, name: "Milk", unit: "ml", status: "active" });
  batch.set(db.doc(`menuItemIngredients/${ids.latte}`), {
    cafeId: ids.cafe, menuItemId: ids.latte, ingredients: [{ inventoryItemId: ids.milk, quantityRequired: 50, unit: "ml" }],
  });
  batch.set(stock, { ...inventory, currentQuantityMilli: 500000, lastTransactionId: "fixture" });
  await batch.commit();
});

after(async () => {
  await Promise.all(Object.values(accounts).map(async ({ client, firestore }) => {
    await terminate(firestore);
    await deleteApp(client);
  }));
  await db.terminate();
  await deleteAdminApp(app);
});

let day;
let month;
let daily;

test("open and unpaid cancelled orders contribute nothing, and a paid table updates each rollup once", async () => {
  await ok(send("owner", "/api/tables", { ...scope, id: ids.table, action: "create", fields: { name: "Table 1" } }));
  const pending = { ...scope, id: randomUUID(), mutationId: randomUUID(), revision: 0, tableId: ids.table,
    customerId: ids.customer, notes: null, orderType: "dine_in",
    items: [{ menuItemId: ids.latte, quantity: 3, unitPriceNpr: 120.25 }, { menuItemId: ids.cake, quantity: 1, unitPriceNpr: 39.25 }],
  };
  await ok(send("staff", "/api/sales/open", pending));
  const salesList = () => db.collection("analyticsDaily").where("cafeId", "==", ids.cafe).get();
  assert.equal((await salesList()).size, 0);
  await ok(send("owner", "/api/sales/cancel", { ...scope, orderId: pending.id }));
  assert.equal((await salesList()).size, 0);
  assert.equal((await record("analyticsInventory", ids.branch, ids.milk).get()).exists, false);

  const live = { ...pending, id: randomUUID(), mutationId: randomUUID() };
  await ok(send("owner", "/api/sales/open", live));
  const checkout = { ...live, openOrder: { id: live.id, revision: 1 }, checkoutId: randomUUID(),
    discount: { type: "fixed", value: 10.01 }, paymentMethod: "cash" };
  await stock.update({ currentQuantityMilli: 1000 });
  assert.equal((await send("staff", "/api/sales", checkout)).status, 409);
  assert.equal((await salesList()).size, 0);
  assert.equal((await db.doc(`tables/${ids.table}`).get()).get("activeOrderId"), live.id);
  await stock.update({ currentQuantityMilli: 500000 });
  const sale = await ok(send("staff", "/api/sales", checkout));
  assert.deepEqual(await ok(send("staff", "/api/sales", checkout)), sale);
  assert.equal((await send("staff", "/api/sales", { ...checkout, openOrder: undefined, orderType: "takeaway" })).status, 409);
  const issued = (await db.doc(`bills/${sale.billId}`).get()).get("issuedAt").toDate();
  day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kathmandu" }).format(issued);
  month = day.slice(0, 7);
  const hour = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", hourCycle: "h23" }).format(issued);
  daily = record("analyticsDaily", ids.branch, day);
  fields(await daily.get(), { orderCount: 1, grossSalesPaisa: 40000, netSalesPaisa: 38999, discountPaisa: 1001,
    billCount: 1, "payments.cash.salesPaisa": 38999, "payments.cash.orderCount": 1, dineInOrderCount: 1,
    dineInSalesPaisa: 38999, customerLinkedOrderCount: 1, fixedDiscountOrderCount: 1, dayOfWeekNumber: new Date(day).getUTCDay(),
  });
  fields(await record("analyticsMonthly", ids.branch, month).get(), { orderCount: 1, netSalesPaisa: 38999 });
  fields(await record("analyticsHourly", ids.branch, `${day}T${hour}`).get(), { orderCount: 1, itemQuantity: 4 });
  const latte = await record("analyticsProducts", ids.branch, ids.latte).get();
  const cake = await record("analyticsProducts", ids.branch, ids.cake).get();
  fields(latte, { unitsSold: 3, orderCount: 1, estimatedCostPaisa: 12075, nameSnapshot: "Latte" });
  assert.equal(latte.get("discountAllocatedPaisa") + cake.get("discountAllocatedPaisa"), 1001);
  assert.equal(latte.get("revenuePaisa") + cake.get("revenuePaisa"), 38999);
  fields(await record("analyticsProfit", ids.branch, "daily", day).get(), {
    unknownCostUnits: 1, estimatedFoodCostPaisa: 12075, estimatedGrossProfitPaisa: 26924,
  });
  fields(await record("analyticsCustomers", ids.branch, ids.customer).get(), { totalOrders: 1, totalVisits: 1, totalSpentPaisa: 38999 });
  fields(await record("analyticsStaff", ids.branch, ids.staff).get(), { orderCount: 1, lastSaleByUserId: accounts.staff.uid });
  fields(await record("analyticsInventory", ids.branch, ids.milk).get(), { usedQuantityMilli: 150000 });
  fields(await record("analyticsEvents", "checkout", checkout.checkoutId).get(), { sourceId: live.id });
  assert.equal((await db.doc(`tables/${ids.table}`).get()).get("activeOrderId"), null);
});

test("walk-in takeaway records QR sales and preserves existing customer and staff rollups", async () => {
  const result = await ok(send("owner", "/api/sales", {
    ...scope, checkoutId: randomUUID(), customerId: null, notes: null, orderType: "takeaway",
    paymentMethod: "qr_bank", discount: null, items: [{ menuItemId: ids.cake, quantity: 1, unitPriceNpr: 39.25 }],
  }));
  const issued = (await db.doc(`bills/${result.billId}`).get()).get("issuedAt").toDate();
  const saleDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kathmandu" }).format(issued);
  fields(await record("analyticsDaily", ids.branch, saleDate).get(), {
    takeawayOrderCount: 1, takeawaySalesPaisa: 3925, "payments.qr_bank.orderCount": 1, "payments.qr_bank.salesPaisa": 3925, walkInOrderCount: 1,
  });
  assert.equal((await db.collection("analyticsCustomers").where("cafeId", "==", ids.cafe).get()).size, 1);
  fields(await record("analyticsCustomers", ids.branch, ids.customer).get(), { totalOrders: 1 });
  fields(await record("analyticsStaff", ids.branch, ids.staff).get(), { orderCount: 1 });
  fields(await record("analyticsProducts", ids.branch, ids.cake).get(), { orderCount: 2 });
});

test("expense create, update, branch and month moves, and delete apply balanced deltas", async () => {
  const id = randomUUID();
  const create = { cafeId: ids.cafe, id, mutationId: randomUUID(), action: "create",
    input: { branchId: ids.branch, category: "rent", description: "Test rent", amountNpr: 520.75, date: "2026-01-01" },
  };
  await ok(send("owner", "/api/expenses", create));
  await ok(send("owner", "/api/expenses", create));
  const firstDay = record("analyticsProfit", ids.branch, "daily", "2026-01-01");
  const firstMonth = record("analyticsProfit", ids.branch, "monthly", "2026-01");
  fields(await firstDay.get(), { totalExpensePaisa: 52075, "expenseByCategoryPaisa.rent": 52075, estimatedOperatingResultPaisa: -52075 });
  fields(await firstMonth.get(), { totalExpensePaisa: 52075 });
  assert.equal((await db.doc(`expenses/${id}`).get()).get("expenseDate").toDate().toISOString(), "2025-12-31T18:15:00.000Z");
  await ok(send("owner", "/api/expenses", { ...create, action: "update", mutationId: randomUUID(),
    input: { ...create.input, amountNpr: 530.25, category: "salary" } }));
  fields(await firstDay.get(), { totalExpensePaisa: 53025, "expenseByCategoryPaisa.salary": 53025, "expenseByCategoryPaisa.rent": 0 });

  await ok(send("admin", "/api/expenses", { ...create, action: "update", mutationId: randomUUID(),
    input: { ...create.input, branchId: null, amountNpr: 624.5, date: "2026-02-01" } }));
  fields(await firstDay.get(), { totalExpensePaisa: 0, "expenseByCategoryPaisa.salary": 0 });
  fields(await firstMonth.get(), { totalExpensePaisa: 0 });
  const secondMonth = record("analyticsProfit", null, "monthly", "2026-02");
  fields(await secondMonth.get(), { totalExpensePaisa: 62450, "expenseByCategoryPaisa.rent": 62450 });
  const remove = { cafeId: ids.cafe, id, action: "delete", mutationId: randomUUID() };
  await ok(send("admin", "/api/expenses", remove));
  await ok(send("admin", "/api/expenses", remove));
  fields(await secondMonth.get(), { totalExpensePaisa: 0, "expenseByCategoryPaisa.rent": 0, estimatedOperatingResultPaisa: 0 });
  assert.equal((await db.doc(`expenses/${id}`).get()).exists, false);
});

test("inventory movements maintain quantity, adjustment deltas, and known cost totals", async () => {
  const purchase = { ...inventory, mutationId: randomUUID(), action: "record", movement: { type: "purchase", quantity: 2.25, unitCostNpr: 20.25 } };
  await ok(send("owner", "/api/inventory", purchase));
  await ok(send("owner", "/api/inventory", purchase));
  const move = (movement) => ok(send("owner", "/api/inventory", { ...inventory, mutationId: randomUUID(), action: "record", movement }));
  await move({ type: "waste", quantity: 1.125, unitCostNpr: 10 });
  await move({ type: "waste", quantity: 0.125 });
  await move({ type: "adjustment", quantity: 350, reason: "Physical count" });
  const aggregate = await record("analyticsInventory", ids.branch, ids.milk).get();
  fields(aggregate, { purchasedQuantityMilli: 2250, purchaseCostPaisa: 4556, usedQuantityMilli: 150000,
    wastedQuantityMilli: 1250, wasteCostPaisa: 1125, wasteWithoutCostQuantityMilli: 125, adjustmentQuantityMilli: -1000 });
  assert.equal((await stock.get()).get("currentQuantityMilli"), 350000);
});

test("aggregate reads enforce cafe, role and plan, and aggregate writes are server-only", async () => {
  const owner = accounts.owner.firestore;
  const staff = accounts.staff.firestore;
  const outsider = accounts.outsider.firestore;
  const admin = accounts.admin.firestore;
  const dailyDoc = (firestore) => doc(firestore, "analyticsDaily", daily.id);
  assert.ok((await getDocFromServer(dailyDoc(owner))).exists());
  for (const client of [outsider, staff]) await assert.rejects(getDocFromServer(dailyDoc(client)), { code: "permission-denied" });
  await assert.rejects(setDoc(dailyDoc(owner), { orderCount: 99 }, { merge: true }), { code: "permission-denied" });
  await assert.rejects(setDoc(doc(owner, "expenses", randomUUID()), { cafeId: ids.cafe }), { code: "permission-denied" });
  const profitId = record("analyticsProfit", ids.branch, "daily", day).id;
  await assert.rejects(getDocFromServer(doc(admin, "analyticsProfit", profitId)), { code: "permission-denied" });
  const products = await getDocsFromServer(query(collection(owner, "analyticsProducts"),
    where("cafeId", "==", ids.cafe), where("branchId", "==", ids.branch), orderBy("unitsSold", "desc"), limit(21)));
  assert.equal(products.size, 2);
  await db.doc(`subscriptions/${ids.cafe}`).update({ planId: "starter" });
  assert.ok((await getDocFromServer(dailyDoc(owner))).exists());
  await assert.rejects(getDocFromServer(doc(owner, "analyticsProfit", profitId)), { code: "permission-denied" });
});
