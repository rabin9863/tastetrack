import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { deleteApp as deleteAdminApp, initializeApp as initializeAdminApp } from "firebase-admin/app";
import { getAuth as adminAuth } from "firebase-admin/auth";
import { getFirestore as adminFirestore } from "firebase-admin/firestore";
import { deleteApp, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { collection, connectFirestoreEmulator, doc, getDocFromServer, getDocsFromServer, getFirestore,
  limit, orderBy, query, setDoc, terminate, where } from "firebase/firestore";

const projectId = "demo-tastetrack";
const origin = new URL(process.env.TABLE_TEST_ORIGIN ?? "http://127.0.0.1:3012");
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
if (!/^127[.]0[.]0[.]1:\d+$/.test(authHost ?? "") || !/^127[.]0[.]0[.]1:\d+$/.test(firestoreHost ?? "")
  || origin.protocol !== "http:" || origin.hostname !== "127.0.0.1") {
  throw new Error("Run these tests with localhost Firebase Auth, Firestore, and Next.js emulators.");
}

const app = initializeAdminApp({ projectId });
const db = adminFirestore(app);
const suffix = randomUUID().slice(0, 8);
const ids = Object.fromEntries(["cafe", "branch", "annex", "counters", "other", "latte", "cake", "milk", "customer", "category", "one", "two", "annexTable", "otherTable"]
  .map((name) => [name, `tables-test-${suffix}-${name}`]));
const password = "Tables-Test-427!";
const date = new Date();
const cafeScope = { cafeId: ids.cafe, branchId: ids.branch };
const accounts = {};
const stock = db.doc(`cafes/${ids.cafe}/branchInventory/${ids.branch}/items/${ids.milk}`);
const customer = db.doc(`customers/${ids.customer}`);
const tableRef = (id) => db.doc(`tables/${id}`);
const orderRef = (id) => db.doc(`orders/${id}`);
const billRef = (id) => db.doc(`bills/${id}`);

async function signIn(name, cafeId, role, branchIds) {
  const email = `${suffix}-${name}@example.invalid`;
  const displayName = `Tables test ${name}`;
  const { uid } = await adminAuth(app).createUser({ email, password, displayName });
  await Promise.all([
    db.doc(`users/${uid}`).set({ uid, displayName, email, status: "active", createdAt: date, updatedAt: date }),
    ...(role ? [db.doc(`cafeMemberships/${cafeId}__${uid}`).set({ cafeId, userId: uid, role, branchIds, status: "active" })] : []),
  ]);
  const client = initializeApp({ apiKey: "demo-api-key", projectId }, randomUUID());
  const auth = getAuth(client);
  connectAuthEmulator(auth, `http://${authHost}`, { disableWarnings: true });
  const firestore = getFirestore(client);
  const [host, port] = firestoreHost.split(":");
  connectFirestoreEmulator(firestore, host, Number(port));
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  return { client, uid, user, firestore };
}

async function send(name, path, body) {
  const token = await accounts[name].user.getIdToken();
  const response = await fetch(new URL(path, origin), {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

async function success(result) {
  const { status, data } = await result;
  assert.equal(status, 200, JSON.stringify(data));
  return data;
}

const tableMutation = (id, action, fields, scope = cafeScope) => ({ ...scope, id, action, ...(fields ? { fields } : {}) });
const openInput = (tableId, changes = {}) => ({
  ...cafeScope, id: randomUUID(), mutationId: randomUUID(), revision: 0,
  tableId, orderType: tableId ? "dine_in" : "takeaway", customerId: null, notes: null,
  items: [{ menuItemId: ids.cake, quantity: 1, unitPriceNpr: 110.5 }], ...changes,
});
const checkoutInput = (openOrder, revision, changes = {}) => ({
  ...openOrder, openOrder: { id: openOrder.id, revision }, checkoutId: randomUUID(), paymentMethod: "cash", discount: null, ...changes,
});
const tableFields = (name, sortOrder = 0) => ({ name, code: null, capacity: null, sortOrder });

test("table identities are unique per branch and category names are unique per cafe", async () => {
  // Uses its own branch so these randomly-identified tables never appear on the main branch floor.
  const counterScope = { cafeId: ids.cafe, branchId: ids.counters };
  const twin = (name, code, scope = counterScope) => send("owner", "/api/tables",
    tableMutation(randomUUID(), "create", { ...tableFields(name), code }, scope));
  const attempts = await Promise.all([twin("Counter", "C1"), twin(" Counter ", "C2")]);
  assert.deepEqual(attempts.map(({ status }) => status).sort(), [200, 409], JSON.stringify(attempts));
  const winningCode = attempts[0].status === 200 ? "C1" : "C2";
  assert.equal((await twin("Counter 2", ` ${winningCode} `)).status, 409);
  assert.equal((await twin("Counter", winningCode, { ...cafeScope, branchId: ids.annex })).status, 200);

  const category = (name, who = "owner", cafeId = ids.cafe) => send(who, "/api/menu/category",
    { cafeId, id: randomUUID(), action: "create", fields: { name, status: "active", sortOrder: 0 } });
  const categories = await Promise.all([category("Drinks"), category(" Drinks ")]);
  assert.deepEqual(categories.map(({ status }) => status).sort(), [200, 409], JSON.stringify(categories));
  assert.equal((await category("Drinks", "other", ids.other)).status, 200);
  assert.equal((await category("Denied", "staff")).status, 403);
  assert.equal((await category("   ")).status, 400);
  await assert.rejects(setDoc(doc(accounts.owner.firestore, "categories", randomUUID()), { cafeId: ids.cafe }),
    { code: "permission-denied" });
});

test("server rejects invalid quantities, negative expenses and Starter stock movements", async () => {
  const badOrder = openInput(null, { items: [{ menuItemId: ids.latte, quantity: 0, unitPriceNpr: 150.25 }] });
  assert.equal((await send("owner", "/api/sales/open", badOrder)).status, 400);
  assert.equal((await send("owner", "/api/expenses", { cafeId: ids.cafe, id: randomUUID(),
    action: "create", mutationId: randomUUID(),
    input: { description: "Milk", date: "2025-01-01", amountNpr: -1, category: "ingredients" },
  })).status, 400);
  assert.equal((await send("owner", "/api/inventory", { ...cafeScope, inventoryItemId: ids.milk,
    action: "record", mutationId: randomUUID(), movement: { type: "purchase", quantity: 1 },
  })).status, 403);
  await assert.rejects(getDocFromServer(doc(accounts.owner.firestore, "inventoryItems", ids.milk)),
    { code: "permission-denied" });
});

before(async () => {
  const [owner, staff, admin, other, shopper] = await Promise.all([
    signIn("owner", ids.cafe, "cafe_owner", [ids.branch, ids.annex, ids.counters]),
    signIn("staff", ids.cafe, "cafe_staff", [ids.branch]),
    signIn("admin", ids.cafe, "cafe_admin", [ids.branch]),
    signIn("other", ids.other, "cafe_owner", [ids.other]),
    signIn("shopper", ids.cafe, null, []),
  ]);
  Object.assign(accounts, { owner, staff, admin, other, shopper });
  const batch = db.batch();
  for (const [id, profile] of [[ids.cafe, owner], [ids.other, other]]) {
    batch.set(db.doc(`cafes/${id}`), { name: "Table test cafe", ownerUserId: profile.uid, status: "active" });
    batch.set(db.doc(`subscriptions/${id}`), { cafeId: id, planId: "starter", status: "active", startDate: date });
  }
  for (const [id, cafeId] of [[ids.branch, ids.cafe], [ids.annex, ids.cafe], [ids.counters, ids.cafe], [ids.other, ids.other]]) {
    batch.set(db.doc(`branches/${id}`), { name: id, cafeId, status: "active" });
  }
  for (const [id, name, price] of [[ids.latte, "Latte", 150.25], [ids.cake, "Cake", 110.5]]) {
    batch.set(db.doc(`menuItems/${id}`), {
      cafeId: ids.cafe, categoryId: ids.category, status: "active", name, sellingPriceNpr: price,
      estimatedCostNpr: 40.25, trackInventory: id === ids.latte,
    });
  }
  batch.set(db.doc(`inventoryItems/${ids.milk}`), { cafeId: ids.cafe, name: "Milk", unit: "ml", status: "active" });
  batch.set(db.doc(`menuItemIngredients/${ids.latte}`), {
    cafeId: ids.cafe, menuItemId: ids.latte, ingredients: [{ inventoryItemId: ids.milk, quantityRequired: 50, unit: "ml" }],
  });
  batch.set(stock, { ...cafeScope, inventoryItemId: ids.milk, currentQuantityMilli: 500000, lastTransactionId: "fixture" });
  batch.set(customer, {
    cafeId: ids.cafe, name: "Test customer", phoneNumber: "+9779812345678", status: "active",
    totalOrders: 0, totalVisits: 0, totalSpentNpr: 0, averageOrderValueNpr: 0,
  });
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

test("table management and dine-in save, reopen, add items, and atomic checkout", async () => {
  await success(send("owner", "/api/tables", tableMutation(ids.one, "create", tableFields("Table 1", 1))));
  await success(send("admin", "/api/tables", tableMutation(ids.two, "create", tableFields("Table 2", 2))));
  await success(send("owner", "/api/tables", tableMutation(ids.one, "edit", { ...tableFields("Table One", 1), capacity: 4 })));
  assert.equal((await tableRef(ids.one).get()).get("capacity"), 4);
  await success(send("admin", "/api/tables", tableMutation(ids.one, "disable")));
  assert.equal((await send("staff", "/api/sales/open", openInput(ids.one))).status, 409);
  await success(send("owner", "/api/tables", tableMutation(ids.one, "enable")));

  const initial = openInput(ids.one, {
    customerId: ids.customer, notes: "Less sugar",
    items: [{ menuItemId: ids.latte, quantity: 2, unitPriceNpr: 150.25 }],
  });
  const saved = await success(send("staff", "/api/sales/open", initial));
  assert.deepEqual(saved, { id: initial.id, revision: 1 });
  assert.deepEqual(await success(send("staff", "/api/sales/open", initial)), saved);
  const floor = accounts.staff.firestore;
  const reopened = await getDocFromServer(doc(floor, "tables", ids.one));
  assert.equal(reopened.get("status"), "occupied");
  assert.equal(reopened.get("activeOrderId"), initial.id);
  assert.equal(reopened.get("activeOrderSummary.totalNpr"), 300.5);
  assert.equal((await send("owner", "/api/tables", tableMutation(ids.one, "disable"))).status, 409);
  const active = await getDocFromServer(doc(floor, "orders", reopened.get("activeOrderId")));
  const originalNumber = active.get("orderNumber");
  assert.equal(active.get("items")[0].quantity, 2);
  assert.equal(active.get("items")[0].addedByUserId, accounts.staff.uid);
  assert.equal(active.get("paymentStatus"), "unpaid");

  await db.doc(`menuItems/${ids.latte}`).update({ sellingPriceNpr: 170, estimatedCostNpr: 55 });
  const updated = { ...initial, mutationId: randomUUID(), revision: 1,
    items: [...initial.items, { menuItemId: ids.cake, quantity: 1, unitPriceNpr: 110.5 }] };
  assert.deepEqual(await success(send("staff", "/api/sales/open", updated)), { id: initial.id, revision: 2 });
  const order = await orderRef(initial.id).get();
  assert.equal(order.get("orderNumber"), originalNumber);
  assert.equal(order.get("items").length, 2);
  assert.equal(order.get("items").find((line) => line.menuItemId === ids.latte).unitPriceNpr, 150.25);
  assert.equal((await billRef(initial.id).get()).exists, false);
  assert.equal((await stock.get()).get("currentQuantityMilli"), 500000);
  assert.equal((await customer.get()).get("totalOrders"), 0);

  const checkout = checkoutInput(updated, 2, { discount: { type: "fixed", value: 11 } });
  assert.equal((await send("owner", "/api/sales", checkoutInput(initial, 1))).status, 409);
  await stock.update({ currentQuantityMilli: 1000 });
  const shortage = await send("owner", "/api/sales", checkout);
  assert.equal(shortage.status, 409);
  assert.match(shortage.data.message, /Not enough Milk/);
  assert.equal((await tableRef(ids.one).get()).get("activeOrderId"), initial.id);
  assert.equal((await orderRef(initial.id).get()).get("status"), "open");
  assert.equal((await billRef(initial.id).get()).exists, false);
  assert.equal((await customer.get()).get("totalOrders"), 0);

  await stock.update({ currentQuantityMilli: 500000 });
  const [first, retry] = await Promise.all([success(send("owner", "/api/sales", checkout)), success(send("owner", "/api/sales", checkout))]);
  assert.deepEqual(first, retry);
  assert.equal(first.orderId, initial.id);
  assert.equal(first.totalNpr, 400);
  const paid = await billRef(first.billId).get();
  assert.equal(paid.get("tableName"), "Table One");
  assert.equal(paid.get("orderNumber"), originalNumber);
  assert.equal(paid.get("items").find((item) => item.menuItemId === ids.latte).estimatedUnitCostNpr, 40.25);
  assert.equal(paid.get("issuedByUserId"), accounts.owner.uid);
  assert.equal((await orderRef(initial.id).get()).get("createdByUserId"), accounts.staff.uid);
  assert.equal((await stock.get()).get("currentQuantityMilli"), 400000);
  assert.equal((await db.collection("inventoryTransactions").where("orderId", "==", initial.id).get()).size, 1);
  const summary = await customer.get();
  for (const [field, expected] of Object.entries({ totalOrders: 1, totalVisits: 1, totalSpentNpr: 400, averageOrderValueNpr: 400 })) {
    assert.equal(summary.get(field), expected);
  }
  assert.ok(summary.get("lastVisitAt"));
  const released = await tableRef(ids.one).get();
  assert.equal(released.get("status"), "available");
  assert.equal(released.get("activeOrderId"), null);
  assert.equal((await send("owner", "/api/sales/cancel", { ...cafeScope, orderId: initial.id })).status, 409);
});

test("only one device opens a table and stale edits cannot replace its order", async () => {
  const drafts = [openInput(ids.two), openInput(ids.two)];
  const attempts = await Promise.all(drafts.map((draft) => send("staff", "/api/sales/open", draft)));
  assert.deepEqual(attempts.map(({ status }) => status).sort(), [200, 409]);
  assert.match(attempts.find(({ status }) => status === 409).data.message, /already has an active order/);
  const winner = drafts[attempts.findIndex(({ status }) => status === 200)];
  const edits = ["First edit", "Second edit"].map((notes) => ({ ...winner, notes, revision: 1, mutationId: randomUUID() }));
  const changes = await Promise.all(edits.map((edit) => send("staff", "/api/sales/open", edit)));
  assert.deepEqual(changes.map(({ status }) => status).sort(), [200, 409]);
  assert.equal((await orderRef(winner.id).get()).get("revision"), 2);
  const cancel = { ...cafeScope, orderId: winner.id };
  assert.equal((await send("staff", "/api/sales/cancel", cancel)).status, 403);
  await success(send("admin", "/api/sales/cancel", cancel));
  await success(send("admin", "/api/sales/cancel", cancel));
  assert.equal((await orderRef(winner.id).get()).get("status"), "cancelled");
  assert.equal((await tableRef(ids.two).get()).get("activeOrderId"), null);
  assert.equal((await billRef(winner.id).get()).exists, false);
  assert.equal((await db.collection("inventoryTransactions").where("orderId", "==", winner.id).get()).size, 0);
});

test("multiple takeaways reopen and complete independently of the table floor", async () => {
  const first = openInput(null);
  const second = openInput(null);
  await Promise.all([success(send("staff", "/api/sales/open", first)), success(send("staff", "/api/sales/open", second))]);
  const client = accounts.staff.firestore;
  const list = () => getDocsFromServer(query(collection(client, "orders"),
    where("cafeId", "==", ids.cafe), where("branchId", "==", ids.branch), where("status", "==", "open"),
    where("orderType", "==", "takeaway"), orderBy("createdAt", "desc"), limit(21)));
  const open = await list();
  assert.deepEqual(open.docs.map(({ id }) => id).sort(), [first.id, second.id].sort());
  assert.notEqual(open.docs[0].get("orderNumber"), open.docs[1].get("orderNumber"));
  assert.equal(open.docs[0].get("tableId"), null);
  assert.equal((await billRef(first.id).get()).exists, false);

  const updated = { ...first, mutationId: randomUUID(), revision: 1, items: [{ ...first.items[0], quantity: 3 }] };
  await success(send("staff", "/api/sales/open", updated));
  const paid = await success(send("staff", "/api/sales", checkoutInput(updated, 2, {
    paymentMethod: "digital_wallet", discount: { type: "percentage", value: 10 },
  })));
  assert.equal(paid.totalNpr, 298.35);
  assert.equal((await billRef(first.id).get()).get("tableId"), null);
  assert.deepEqual((await list()).docs.map(({ id }) => id), [second.id]);
  assert.equal((await tableRef(ids.one).get()).get("status"), "available");
});

test("table reads and mutations enforce cafe, branch, role, and write boundaries", async () => {
  const annex = { cafeId: ids.cafe, branchId: ids.annex };
  const other = { cafeId: ids.other, branchId: ids.other };
  await success(send("owner", "/api/tables", tableMutation(ids.annexTable, "create", tableFields("Annex"), annex)));
  await success(send("other", "/api/tables", tableMutation(ids.otherTable, "create", tableFields("Other cafe"), other)));
  const staff = accounts.staff.firestore;
  const owner = accounts.owner.firestore;
  for (const [firestore, id] of [[staff, ids.annexTable], [owner, ids.otherTable], [accounts.shopper.firestore, ids.one]]) {
    await assert.rejects(getDocFromServer(doc(firestore, "tables", id)), { code: "permission-denied" });
  }
  const floor = await getDocsFromServer(query(collection(staff, "tables"), where("cafeId", "==", ids.cafe),
    where("branchId", "==", ids.branch), orderBy("sortOrder"), limit(21)));
  assert.deepEqual(floor.docs.map(({ id }) => id), [ids.one, ids.two]);
  assert.equal((await send("staff", "/api/sales/open", openInput(ids.annexTable, annex))).status, 403);
  assert.equal((await send("owner", "/api/tables", tableMutation(ids.otherTable, "edit", tableFields("Changed"), other))).status, 403);
  assert.equal((await send("staff", "/api/tables", tableMutation(ids.one, "disable"))).status, 403);
  const tableless = openInput(null, { orderType: "dine_in" });
  assert.equal((await send("owner", "/api/sales/open", tableless)).status, 400);
  assert.equal((await send("owner", "/api/sales", { ...tableless, paymentMethod: "cash", checkoutId: randomUUID(), discount: null })).status, 409);
  await assert.rejects(setDoc(doc(owner, "tables", ids.one), { status: "occupied" }, { merge: true }), { code: "permission-denied" });
});
