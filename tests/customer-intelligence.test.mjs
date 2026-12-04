import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { doc, getDocFromServer, setDoc, updateDoc } from "firebase/firestore";
import { importFixture } from "./helpers/import-fixture.mjs";

const { db, ids, accounts, setup, close, request, scope, date, aggregate, upload, action } = importFixture();
const normalized = "+9779823456781";
const mobile = "9823456781";
const profile = (id) => db.doc(`customers/${id}`);
const phoneIndex = (cafeId, phone) => db.doc(`customerPhoneIndex/${createHash("sha256").update(JSON.stringify([cafeId, phone])).digest("hex")}`);
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kathmandu" }).format(new Date());
const now = new Date();

const call = (path, body, who = "owner") => request(path, { body, who });
const customer = (action, fields = {}, who) => call("/api/customers", { cafeId: ids.cafe, action, ...fields }, who);
const remediation = (action, fields = {}, who) => call("/api/customers/remediation", { cafeId: ids.cafe, action, ...fields }, who);
const advanced = (kind, fields = {}, who) => call("/api/analytics/advanced", { ...scope, kind, ...fields }, who);
const recipe = (action, fields = {}, who) => call("/api/menu/recipe", { cafeId: ids.cafe, menuItemId: ids.latte, action, ...fields }, who);
const checkout = (fields = {}, who = "owner") => call("/api/sales", {
  ...scope, checkoutId: randomUUID(), orderType: "takeaway", paymentMethod: "cash", discount: null, notes: null,
  customerId: null, items: [{ menuItemId: ids.latte, quantity: 1, unitPriceNpr: 600 }], ...fields,
}, who);

async function ok(result) {
  const { status, data } = await result;
  assert.equal(status, 200, JSON.stringify(data));
  return data;
}

before(async () => {
  await setup();
  await db.doc(`subscriptions/${ids.cafe}`).update({ planId: "pro" });
});
after(close);

test("concurrent creation claims one tenant phone across mobile formats and leaves another cafe independent", async () => {
  const formats = [mobile, `0${mobile}`, normalized, normalized.slice(1), "+977 (982) 345-6781", mobile];
  const attempts = await Promise.all(formats.map((phoneNumber, i) => ok(customer("create", {
    name: "One identity", phoneNumber,
  }, ["owner", "admin", "staff"][i % 3]))));
  assert.equal(attempts.filter(({ existing }) => !existing).length, 1);
  assert.equal(new Set(attempts.map(({ id }) => id)).size, 1);
  const id = attempts[0].id;
  const stored = await profile(id).get();
  assert.equal(stored.get("normalizedPhone"), normalized);
  assert.equal(stored.get("phoneNumber"), normalized);
  const index = await phoneIndex(ids.cafe, normalized).get();
  assert.equal(index.get("customerId"), id);
  assert.equal(index.get("cafeId"), ids.cafe);
  assert.equal((await db.collection("customers").where("cafeId", "==", ids.cafe).where("phoneNumber", "==", normalized).get()).size, 1);
  const secondCafe = await ok(customer("create", { cafeId: ids.outside, name: "Outside customer", phoneNumber: mobile }, "outsider"));
  assert.notEqual(secondCafe.id, id);
  assert.equal((await customer("lookup", { phoneNumber: mobile }, "outsider")).status, 403);
  assert.equal((await ok(customer("lookup", { cafeId: ids.outside, phoneNumber: mobile }, "outsider"))).customer.id, secondCafe.id);
  await assert.rejects(getDocFromServer(doc(accounts.owner.firestore, index.ref.path)), { code: "permission-denied" });
  await assert.rejects(setDoc(doc(accounts.owner.firestore, "customers", "bypass"), { cafeId: ids.cafe }), { code: "permission-denied" });
  await assert.rejects(updateDoc(doc(accounts.owner.firestore, stored.ref.path), { phoneNumber: "+9779812345678" }), { code: "permission-denied" });
});

test("phone edits reserve inactive identities, reject conflicts, and update both keys atomically", async () => {
  const current = await ok(customer("create", { name: "Editable", phoneNumber: "9823456782" }));
  const persisted = () => profile(current.id).get();
  const fields = { id: current.id, name: "Edited", phoneNumber: "09823456782" };
  await ok(customer("update", fields));
  assert.equal((await persisted()).get("normalizedPhone"), "+9779823456782");
  const duplicate = await customer("update", { ...fields, phoneNumber: mobile });
  assert.equal(duplicate.status, 409);
  assert.match(duplicate.data.message, /already linked to another customer/);
  await ok(customer("status", { id: current.id, status: "inactive" }));
  assert.equal((await ok(customer("create", { name: "Duplicate", phoneNumber: "9823456782" }))).id, current.id);
  assert.equal((await customer("status", { id: current.id, status: "active" }, "staff")).status, 403);
  assert.equal((await customer("update", { ...fields, cafeId: ids.outside }, "outsider")).status, 404);
  await ok(customer("update", { ...fields, phoneNumber: "9823456783" }));
  assert.equal((await phoneIndex(ids.cafe, "+9779823456782").get()).exists, false);
  assert.equal((await phoneIndex(ids.cafe, "+9779823456783").get()).get("customerId"), current.id);
});

test("POS lookup selects a single legacy profile and import matches it without creating a new customer", async () => {
  const found = await ok(customer("lookup", { phoneNumber: "9779812345678" }, "staff"));
  assert.equal(found.customer.id, ids.customer);
  const sale = await ok(checkout({ customerId: found.customer.id }, "staff"));
  assert.equal((await db.doc(`bills/${sale.billId}`).get()).get("customerId"), ids.customer);
  const csv = [
    "date,order_number,bill_number,item,qty,rate,discount,total,order_type,payment,phone,customer_name",
    `${date},POS-ID,POS-BILL,Latte,1,100,0,100,pickup,cash,09812345678,Historical name`,
  ].join("\n");
  const { job: uploaded } = await ok(upload("sales", csv));
  const { job: review } = await ok(action(uploaded, "validate", { options: { ...uploaded.options, createCustomers: true } }));
  assert.equal(review.preview.customersMatched, 1);
  await ok(action(review, "confirm", { confirmed: true, revision: review.revision }));
  const { job } = await ok(action(review, "process"));
  assert.equal(job.importedRows, 1);
  const bills = await db.collection("bills").where("cafeId", "==", ids.cafe).where("externalBillNumber", "==", "POS-BILL").get();
  assert.equal(bills.docs[0].get("customerId"), ids.customer);
  assert.equal((await phoneIndex(ids.cafe, "+9779812345678").get()).get("customerId"), ids.customer);
});

test("parallel optional customer imports and POS creation converge on one customer and replay safely", async () => {
  const mobile = "9821004567";
  const sales = (suffix) => [
    "date,order_number,bill_number,item,qty,rate,discount,total,order_type,payment,phone,customer_name",
    `${date},RACE-${suffix},RACE-BILL-${suffix},Latte,1,100,0,100,pickup,cash,${mobile},Concurrent customer`,
  ].join("\n");
  const jobs = await Promise.all(["A", "B"].map(async (suffix) => {
    const { job: uploaded } = await ok(upload("sales", sales(suffix), { branchId: ids.annex }));
    const { job: review } = await ok(action(uploaded, "validate", { options: { ...uploaded.options, createCustomers: true } }));
    assert.equal(review.preview.customersToCreate, 1);
    return (await ok(action(review, "confirm", { confirmed: true, revision: review.revision }))).job;
  }));
  await Promise.all([
    ...jobs.map((job) => ok(action(job, "process"))),
    ok(customer("create", { name: "Concurrent customer", phoneNumber: `0${mobile}` }, "staff")),
  ]);
  for (const job of jobs) assert.equal((await ok(action(job, "process"))).job.importedRows, 1);
  const matches = await db.collection("customers").where("cafeId", "==", ids.cafe).where("phoneNumber", "==", `+977${mobile}`).get();
  assert.equal(matches.size, 1);
  assert.equal(matches.docs[0].get("totalOrders"), 2);
  assert.equal(matches.docs[0].get("totalSpentNpr"), 200);
  const bills = await db.collection("bills").where("cafeId", "==", ids.cafe).where("customerId", "==", matches.docs[0].id).get();
  assert.equal(bills.size, 2);
});

test("duplicate review and controlled merge consolidate paid history, preserve bills, and resolve future legacy IDs", async () => {
  const duplicatePhone = "+9779834456788";
  // Simulate opening a cafe with pre-index legacy data.
  await db.doc(`customerIdentityState/${ids.cafe}`).delete();
  const first = `${ids.cafe}-merge-a`, chosen = `${ids.cafe}-merge-b`;
  await Promise.all([
    profile(first).set({ cafeId: ids.cafe, name: "Prior profile", status: "active", phoneNumber: "+977 (983) 445-6788", totalOrders: 99 }),
    profile(chosen).set({ cafeId: ids.cafe, name: "Chosen profile", status: "active", phoneNumber: duplicatePhone, totalOrders: 99 }),
  ]);
  const seeded = [[first, 300, "prior-order"], [chosen, 120, "latest-order"], [chosen, 300, "prior-order"]];
  for (const [index, [id, totalNpr, orderId]] of seeded.entries()) {
    await db.doc(`bills/${ids.cafe}-merge-${index}`).set({ ...scope, customerId: id, totalNpr, orderId,
      discountNpr: 0, paymentStatus: "paid", issuedAt: new Date(now.getTime() - (3 - index) * 3600000), orderType: "takeaway" });
  }
  await aggregate("analyticsCustomers", ids.main, first).set({ ...scope, customerId: first, totalOrders: 99, totalVisits: 99, totalSpentPaisa: 77777, lastVisitAt: now });
  const before = await db.doc(`bills/${ids.cafe}-merge-0`).get();
  const review = await ok(remediation("review"));
  assert.deepEqual(review.groups.find(({ phone }) => phone === duplicatePhone).customers.map(({ id }) => id).sort(), [first, chosen]);
  const selection = { canonicalId: chosen, phone: duplicatePhone, customerIds: [first, chosen] };
  assert.equal((await remediation("merge", selection, "staff")).status, 403);
  assert.equal((await remediation("merge", { ...selection, cafeId: ids.outside }, "outsider")).status, 409);
  assert.equal((await remediation("merge", { ...selection, customerIds: [chosen, "unexpected-profile"] })).status, 409);
  assert.equal((await customer("create", { name: "Third profile", phoneNumber: duplicatePhone })).status, 409);
  assert.equal((await customer("lookup", { phoneNumber: duplicatePhone })).status, 409);
  const beforeRfm = await ok(advanced("rfm"));
  assert.equal(beforeRfm.rows.some(({ id }) => id === first), false);
  const result = await ok(remediation("merge", selection, "admin"));
  assert.deepEqual(result, { canonicalId: chosen, merged: 1, rebuiltOrders: 2 });
  assert.deepEqual(await ok(remediation("merge", selection, "admin")), { canonicalId: chosen, alreadyMerged: true });
  const canonical = await profile(chosen).get();
  assert.equal(canonical.get("totalOrders"), 2);
  assert.equal(canonical.get("totalSpentNpr"), 420);
  assert.equal(canonical.get("averageOrderValueNpr"), 210);
  assert.deepEqual(canonical.get("mergedCustomerIds"), [first]);
  assert.equal((await profile(first).get()).get("status"), "merged");
  assert.equal((await profile(first).get()).get("mergedIntoCustomerId"), chosen);
  assert.deepEqual((await before.ref.get()).data(), before.data());
  assert.equal((await aggregate("analyticsCustomers", ids.main, first).get()).exists, false);
  assert.equal((await ok(customer("lookup", { phoneNumber: duplicatePhone }))).customer.id, chosen);
  const sale = await ok(checkout({ customerId: first }));
  assert.equal((await db.doc(`bills/${sale.billId}`).get()).get("customerId"), chosen);
  assert.equal((await ok(advanced("rfm", { customerId: chosen }))).rows[0].orders, 3);
});

test("phone backfill normalizes unique profiles, flags duplicates, and preserves existing index ownership", async () => {
  const legacy = `${ids.cafe}-legacy`, group = `${ids.cafe}-dup`;
  const legacyPhone = "+9779834456789", dupPhone = "+9779834456790", conflictPhone = "+9779834456791";
  const conflict = `${ids.cafe}-conflict`;
  await Promise.all([
    profile(legacy).set({ cafeId: ids.cafe, name: "Legacy", status: "active", phoneNumber: "983 445-6789" }),
    profile(group).set({ cafeId: ids.cafe, name: "Duplicate one", status: "active", phoneNumber: dupPhone }),
    profile(`${group}-two`).set({ cafeId: ids.cafe, name: "Duplicate two", status: "inactive", phoneNumber: dupPhone }),
    profile(conflict).set({ cafeId: ids.cafe, name: "Conflicting customer", status: "active", phoneNumber: conflictPhone }),
    phoneIndex(ids.cafe, conflictPhone).set({ cafeId: ids.cafe, normalizedPhone: conflictPhone, customerId: "unavailable" }),
  ]);
  const result = await ok(remediation("backfill"));
  assert.ok(result.indexed >= 1);
  assert.equal(result.duplicateCount, 1);
  assert.equal(result.conflicts, 1);
  assert.equal((await profile(legacy).get()).get("phoneNumber"), legacyPhone);
  assert.equal((await phoneIndex(ids.cafe, legacyPhone).get()).get("customerId"), legacy);
  assert.equal((await phoneIndex(ids.cafe, dupPhone).get()).exists, false);
  assert.equal((await phoneIndex(ids.cafe, conflictPhone).get()).get("customerId"), "unavailable");
  assert.equal((await customer("lookup", { phoneNumber: dupPhone })).status, 409);
});

test("recipe snapshots prefer complete inventory rates, fall back to direct cost, and enforce manager access and units", async () => {
  const ingredients = [{ inventoryItemId: ids.milk, quantityRequired: 10, unit: "ml" }];
  assert.equal((await recipe("read", {}, "staff")).status, 403);
  assert.equal((await recipe("read", {}, "outsider")).status, 403);
  const direct = await ok(recipe("read"));
  assert.equal(direct.costSource, "direct");
  assert.equal(direct.estimatedUnitCostNpr, 70);
  assert.equal((await recipe("save", { ingredients: [{ ...ingredients[0], unit: "l" }] })).status, 400);
  assert.equal((await ok(recipe("save", { ingredients }, "admin"))).costSource, "direct");
  await db.doc(`inventoryItems/${ids.milk}`).update({ estimatedUnitCostNpr: 2.5 });
  const estimate = await ok(recipe("read"));
  assert.equal(estimate.estimatedRecipeCostNpr, 25);
  assert.equal(estimate.costSource, "recipe");
  const result = await ok(checkout());
  assert.equal((await db.doc(`bills/${result.billId}`).get()).get("items")[0].estimatedUnitCostNpr, 25);
});

test("RFM small cohorts yield Champions, At Risk and New Customers while excluding walk-ins and other cafes", async () => {
  for (const [suffix, days, totalOrders, totalSpentPaisa] of [
    ["champion", 2, 10, 330000], ["risk", 75, 6, 170000], ["new", 3, 1, 30000], ["lost", 140, 3, 30000],
  ]) {
    const id = `${ids.cafe}-${suffix}`;
    await profile(id).set({ cafeId: ids.cafe, name: suffix, status: "active" });
    await aggregate("analyticsCustomers", ids.main, id).set({ ...scope, customerId: id, totalOrders, totalVisits: totalOrders, totalSpentPaisa,
      lastVisitAt: new Date(Date.now() - days * 86400000) });
  }
  const report = await ok(advanced("rfm"));
  const byName = new Map(report.rows.map((row) => [row.name, row]));
  assert.equal(byName.get("champion").segment, "Champions");
  assert.equal(byName.get("risk").segment, "At Risk");
  assert.equal(byName.get("new").segment, "New Customers");
  assert.equal(byName.get("lost").segment, "Lost");
  assert.deepEqual(Object.values(byName.get("champion")).slice(-4), [5, 5, 5, "Champions"]);
  assert.ok(report.rows.every(({ id }) => id && !id.includes(ids.outside)));
  assert.equal((await advanced("rfm", {}, "staff")).status, 403);
  assert.equal((await advanced("rfm", {}, "outsider")).status, 403);
  assert.equal((await advanced("rfm", { branchId: ids.outside })).status, 403);
  assert.ok((await ok(advanced("rfm", { branchId: ids.annex }))).rows.every(({ name }) => !["champion", "risk", "new", "lost"].includes(name)));
});

test("large RFM cohorts use deterministic quintiles with equal scores for tied values", async () => {
  const branchScope = { ...scope, branchId: ids.annex };
  const batch = db.batch();
  for (let index = 0; index < 10; index++) {
    const id = `${ids.cafe}-quantile-${index}`;
    batch.set(profile(id), { cafeId: ids.cafe, name: `Quantile ${index}`, status: "active" });
    batch.set(aggregate("analyticsCustomers", ids.annex, id), {
      ...branchScope, customerId: id, totalOrders: Math.floor(index / 2) + 2, totalVisits: Math.floor(index / 2) + 2,
      totalSpentPaisa: (index + 1) * 10_000, lastVisitAt: new Date(now.getTime() - (9 - index) * 86400000),
    });
  }
  await batch.commit();
  const report = await ok(advanced("rfm", { branchId: ids.annex }));
  const tied = report.rows.filter(({ name }) => name === "Quantile 8" || name === "Quantile 9");
  assert.equal(tied.length, 2);
  assert.equal(tied[0].f, tied[1].f);
  assert.deepEqual(tied.map(({ r, m }) => [r, m]), [[5, 5], [5, 5]]);
  assert.equal(report.rows.find(({ name }) => name === "Quantile 0").m, 1);
});

test("Menu Engineering classifies four quadrants from sale snapshots and withholds missing costs", async () => {
  const items = [
    ["Star product", 9, 20, "Star"], ["Plowhorse product", 8, 90, "Plowhorse"],
    ["Puzzle product", 2, 30, "Puzzle"], ["Dog product", 1, 95, "Dog"],
    ["Unpriced product", 1, null, null],
  ];
  for (const [index, [name, quantity, estimatedCostNpr]] of items.entries()) {
    const menuItemId = `${ids.cafe}-menu-${index}`;
    await db.doc(`menuItems/${menuItemId}`).set({ cafeId: ids.cafe, status: "active", name,
      trackInventory: false, sellingPriceNpr: 100, estimatedCostNpr });
    await ok(checkout({ branchId: ids.annex, items: [{ menuItemId, quantity, unitPriceNpr: 100 }] }));
    await db.doc(`menuItems/${menuItemId}`).update({ sellingPriceNpr: 900, estimatedCostNpr: 800 });
  }
  const fields = { branchId: ids.annex, from: today, through: today };
  const report = await ok(advanced("menu", fields));
  const byName = new Map(report.rows.map((row) => [row.name, row]));
  for (const [name, , , quadrant] of items) assert.equal(byName.get(name).quadrant, quadrant);
  assert.equal(byName.get("Star product").marginPaisa, 8000);
  assert.equal(byName.get("Unpriced product").coverage, 0);
  assert.equal(byName.get("Unpriced product").marginPaisa, null);
  assert.equal((await advanced("menu", fields, "staff")).status, 403);
  assert.equal((await advanced("menu", fields, "outsider")).status, 403);

  const earlier = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kathmandu" }).format(now.getTime() - 2 * 86_400_000);
  const earlierScope = { ...scope, branchId: ids.annex, businessDate: earlier };
  await aggregate("analyticsDaily", ids.annex, earlier).set({ ...earlierScope, itemQuantity: 2 });
  await aggregate("analyticsProductDays", ids.annex, earlier, "archived").set({
    ...earlierScope, menuItemId: "archived", name: "Archived product", units: 2,
    revenuePaisa: 12_000, costPaisa: 4_000, unknownCostUnits: 0,
  });
  const multiDay = await ok(advanced("menu", { ...fields, from: earlier }));
  assert.deepEqual(multiDay.missingDays, []);
  assert.equal(multiDay.rows.find(({ name }) => name === "Archived product").marginPaisa, 4_000);
  assert.equal(multiDay.rows.find(({ name }) => name === "Star product").marginPaisa, 8_000);

  const productDay = await db.collection("analyticsProductDays").where("cafeId", "==", ids.cafe).where("branchId", "==", ids.annex).where("businessDate", "==", today).get();
  await productDay.docs[0].ref.delete();
  const incomplete = await ok(advanced("menu", fields));
  assert.deepEqual(incomplete.missingDays, [today]);
  assert.ok(incomplete.rows.every(({ quadrant }) => quadrant === null));
  await ok(advanced("rebuildMenuDay", fields, "admin"));
  await ok(advanced("rebuildMenuDay", fields, "admin"));
  assert.deepEqual(await ok(advanced("menu", fields)), report);

  await db.doc(`subscriptions/${ids.cafe}`).update({ planId: "growth" });
  assert.equal((await advanced("menu", fields)).status, 403);
  assert.equal((await advanced("rfm")).status, 403);
  assert.equal((await call("/api/analytics/summary", { ...scope, kind: "customers" })).status, 200);
});
