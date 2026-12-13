import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { doc, getDocFromServer, setDoc, updateDoc } from "firebase/firestore";
import { importFixture } from "./helpers/import-fixture.mjs";

const fixture = importFixture();
const { db, ids, accounts, setup, close, request, upload, action, stock, date, slashDate, aggregate } = fixture;
const sales = [
  "When,Time,Order Number,Invoice,Counter,Item,Sku,Qty,Rate,Discount,Total,Cost,Phone,Guest,Service Type,Payment,Table,Staff,Category",
  `${slashDate},14:18,STORE-51,B-51,Old Main,Legacy Latte,LAT-1,2,100.25,10,230.50,30.15,9812345678,Customer Snapshot,table,eSewa,T-4,Old Staff,Old Drinks`,
  `${slashDate},,STORE-51,B-51,Old Main,"Cardamom, Cake",,1,40,10,230.50,,,,,,,,Legacy Bakery`,
  `${slashDate},15:15,STORE-52,B-52,annex,Latte,,1,50,0,50,,,,pickup,bank transfer,,Unlinked Staff,`,
].join("\r\n");

async function ok(result) {
  const { status, data } = await result;
  assert.equal(status, 200, JSON.stringify(data));
  return data;
}
async function job(result) { return (await ok(result)).job; }
async function validate(uploaded, options = uploaded.options) { return job(action(uploaded, "validate", { options })); }
async function confirm(review) { return job(action(review, "confirm", { confirmed: true, revision: review.revision })); }
async function run(review) {
  let pending = await confirm(review);
  while (pending.status === "importing") pending = await job(action(pending, "process"));
  return pending;
}
const imports = (name) => db.collection(name).where("cafeId", "==", ids.cafe).where("source", "==", "import").get();
function simpleOptions(uploaded, branchId = ids.main) {
  return { ...uploaded.options, createCustomers: true, saleDefaults: { branchId, orderType: "takeaway", paymentMethod: "cash" } };
}

before(() => setup());
after(close);

function saleOptions(uploaded) {
  return { ...uploaded.options, mapping: { ...uploaded.options.mapping, date: 0, branch: 4 },
    aliases: { branch: "Old Main = Main", product: "Legacy Latte = Latte", staff: "Old Staff = Staff Member" } };
}

test("upload, mapping, grouped historical bills, snapshots, matching, analytics, and retry", async () => {
  const initial = await job(upload("sales", sales, { branchId: "", who: "admin" }));
  assert.equal(initial.status, "uploaded");
  assert.equal(initial.totalRows, 3);
  assert.equal(initial.options.mapping.quantity, 7);
  assert.equal(initial.options.mapping.price, 8);
  assert.equal((await action(initial, "process")).status, 409);
  assert.equal((await imports("orders")).size, 0);
  const preview = await validate(initial, saleOptions(initial));
  assert.equal(preview.status, "ready", JSON.stringify(preview.errors));
  assert.equal(preview.preview.orders, 2);
  assert.equal(preview.preview.bills, 2);
  assert.equal(preview.preview.customersMatched, 1);
  assert.equal(preview.preview.productsUnmatched, 1);
  assert.equal(preview.preview.from, date);
  assert.match(preview.preview.rows[0].details, /\+9779812345678/);
  assert.deepEqual([...preview.preview.branches].sort(), ["Annex", "Main"]);
  assert.equal((await action(preview, "confirm", { confirmed: false, revision: preview.revision })).status, 400);
  assert.equal((await action(preview, "confirm", { confirmed: true, revision: "older-review" })).status, 409);
  assert.equal((await imports("bills")).size, 0);
  const done = await run(preview);
  assert.equal(done.status, "completed");
  assert.equal(done.importedRows, 3);
  const orders = (await imports("orders")).docs;
  const main = orders.find((record) => record.get("branchId") === ids.main);
  const annex = orders.find((record) => record.get("branchId") === ids.annex);
  assert.equal(main.get("status"), "completed");
  assert.equal(main.get("paymentMethod"), "digital_wallet");
  assert.equal(main.get("originalPaymentMethod"), "eSewa");
  assert.equal(main.get("tableId"), null);
  assert.equal(main.get("tableName"), "T-4");
  assert.equal(main.get("staffProfileId"), ids.staff);
  assert.equal(main.get("staffNameSnapshot"), "Old Staff");
  assert.equal(main.get("customerId"), ids.customer);
  assert.equal(main.get("customerName"), "Customer Snapshot");
  assert.equal(main.get("importJobId"), done.id);
  assert.equal(main.get("sourceRowNumber"), 2);
  assert.equal(main.get("sourceExternalId"), "STORE-51");
  assert.equal(main.get("totalNpr"), 230.50);
  const [latte, cake] = main.get("items");
  assert.equal(latte.unitPriceNpr, 100.25);
  assert.equal(latte.estimatedUnitCostNpr, 30.15);
  assert.equal(latte.categoryNameSnapshot, "Old Drinks");
  assert.equal(latte.menuItemId, ids.latte);
  assert.equal(latte.discountAllocatedNpr + cake.discountAllocatedNpr, 10);
  assert.match(cake.menuItemId, /^historical-/);
  assert.equal(cake.name, "Cardamom, Cake");
  assert.equal(annex.get("customerId"), null);
  assert.equal(annex.get("staffProfileId"), null);
  assert.equal(annex.get("staffNameSnapshot"), "Unlinked Staff");
  assert.equal(annex.get("paymentMethod"), "qr_bank");
  const bill = await db.doc(`bills/${main.get("billId")}`).get();
  assert.equal(bill.get("billNumber"), "B-51");
  assert.equal(bill.get("orderId"), main.id);
  const daily = await aggregate("analyticsDaily", ids.main, date).get();
  assert.equal(daily.get("netSalesPaisa"), 23050);
  assert.equal(daily.get("orderCount"), 1);
  assert.equal((await aggregate("analyticsMonthly", ids.main, date.slice(0, 7)).get()).get("netSalesPaisa"), 23050);
  assert.equal((await aggregate("analyticsHourly", ids.main, `${date}T14`).get()).get("netSalesPaisa"), 23050);
  assert.equal((await aggregate("analyticsProducts", ids.main, ids.latte).get()).get("unitsSold"), 2);
  assert.equal((await aggregate("analyticsStaff", ids.main, ids.staff).get()).get("orderCount"), 1);
  assert.equal((await aggregate("analyticsCustomers", ids.main, ids.customer).get()).get("totalSpentPaisa"), 23050);
  assert.equal((await aggregate("analyticsProfit", ids.main, "daily", date).get()).get("estimatedFoodCostPaisa"), 6030);
  assert.equal((await stock.get()).get("currentQuantityMilli"), 90000);
  assert.equal((await db.collection("salesCounters").get()).docs.filter((record) => record.id.includes(ids.cafe)).length, 0);
  const customer = await db.doc(`customers/${ids.customer}`).get();
  assert.equal(customer.get("totalOrders"), 2);
  assert.equal(customer.get("totalSpentNpr"), 730.50);
  assert.ok(customer.get("firstVisitAt").toMillis() < customer.get("lastVisitAt").toMillis());
  const retried = await job(action(done, "process"));
  assert.equal(retried.importedRows, 3);
  const repeated = await job(upload("sales", sales, { branchId: "", fileName: "renamed.csv" }));
  const repeatPreview = await validate(repeated, saleOptions(repeated));
  assert.equal(repeatPreview.preview.duplicates, 3);
  assert.equal(repeatPreview.preview.orders, 0);
  const repeat = await run(repeatPreview);
  assert.equal(repeat.importedRows, 0);
  assert.equal(repeat.skippedRows, 3);
  assert.equal((await imports("bills")).size, 2);
  assert.equal((await daily.ref.get()).get("netSalesPaisa"), 23050);
  assert.equal((await customer.ref.get()).get("totalOrders"), 2);
  const history = await ok(request(`/api/imports?cafeId=${ids.cafe}`));
  assert.equal(history.jobs.find((entry) => entry.id === done.id).confirmedByName, "Import owner");
  assert.equal(history.jobs[0].preview, undefined);
  const detail = await job(request(`/api/imports?cafeId=${ids.cafe}&jobId=${done.id}`));
  assert.equal(detail.options.mapping.date, 0);
  assert.equal(detail.fileHash, undefined);
});

test("expense import applies dated deltas, preserves multiline text, and retries once", async () => {
  const csv = `date,description,category,amount,payment,reference\n${date},"Office, rent\nNovember",Rent,120.05,card,EXP-1`;
  const ready = await validate(await job(upload("expenses", csv, { branchId: "" })));
  const completed = await run(ready);
  assert.equal(completed.importedRows, 1);
  const expense = (await imports("expenses")).docs[0];
  assert.equal(expense.get("description"), "Office, rent November");
  assert.equal(expense.get("analyticsApplied"), true);
  const daily = aggregate("analyticsProfit", null, "daily", date);
  const monthly = aggregate("analyticsProfit", null, "monthly", date.slice(0, 7));
  assert.equal((await daily.get()).get("totalExpensePaisa"), 12005);
  assert.equal((await monthly.get()).get("estimatedOperatingResultPaisa"), -12005);
  assert.equal((await run(await validate(await job(upload("expenses", csv, { branchId: "" }))))).skippedRows, 1);
  assert.equal((await monthly.get()).get("totalExpensePaisa"), 12005);
  await ok(request("/api/expenses", { body: { cafeId: ids.cafe, id: expense.id, mutationId: crypto.randomUUID(), action: "update",
    input: { date, amountNpr: 100, description: "Corrected rent", category: "rent", branchId: null } } }));
  assert.equal((await monthly.get()).get("totalExpensePaisa"), 10000);
});

test("inventory history validates units and updates only the ledger and analytics", async () => {
  const csv = `date,sku,movement_type,quantity,unit,unit_cost,reason,reference\n${date},MI-1,waste,3.25,ml,2,Spoiled,ST-1\n${date},MI-1,adjustment,-2,ml,,Audit,ST-2`;
  const invalid = await validate(await job(upload("inventory", csv.replace("3.25,ml", "3.25,l"))));
  assert.equal(invalid.invalidRows, 1);
  assert.equal((await action(invalid, "confirm", { confirmed: true, revision: invalid.revision })).status, 409);
  const ready = await validate(await job(upload("inventory", csv)));
  assert.equal((await run(ready)).importedRows, 2);
  const history = await imports("inventoryTransactions");
  assert.equal(history.size, 2);
  const adjustment = history.docs.find((record) => record.get("type") === "adjustment");
  assert.equal(adjustment.get("quantityDeltaMilli"), -2000);
  assert.equal(adjustment.get("analyticsOnly"), true);
  const summary = await aggregate("analyticsInventory", ids.main, ids.milk).get();
  assert.equal(summary.get("wastedQuantityMilli"), 3250);
  assert.equal(summary.get("wasteCostPaisa"), 650);
  assert.equal(summary.get("adjustmentQuantityMilli"), -2000);
  assert.equal(summary.get("lastMovementAt").toDate().toISOString().slice(11), "18:15:00.000Z");
  assert.equal((await stock.get()).get("currentQuantityMilli"), 90000);
  assert.equal((await stock.get()).get("lastTransactionId"), "old");
});

test("invalid and ambiguous dates require corrections and validation reports exclude contacts", async () => {
  const make = (value) => `Date,Item,Qty,Rate,Order Type,Payment,Phone\n${value},Latte,1,100,table,cash,9812345678`;
  const invalid = await validate(await job(upload("sales", make("2025-02-30"))));
  assert.equal(invalid.invalidRows, 1);
  assert.equal(invalid.status, "failed");
  assert.doesNotMatch(JSON.stringify(invalid.preview.issues), /9812345678/);
  const initial = await job(upload("sales", make("01/02/2026")));
  const ambiguous = await validate(initial);
  assert.match(ambiguous.preview.issues[0].message, /Ambiguous/);
  const review = await validate(ambiguous, { ...ambiguous.options, dateFormat: "DD/MM/YYYY" });
  assert.equal(review.status, "ready");
  assert.equal(review.preview.from, "2026-02-01");
  assert.match(review.preview.warnings[0], /one order per row/);
  const mismatch = await job(upload("sales", sales.replaceAll("230.50", "220.50"), { branchId: "" }));
  const reused = await validate(mismatch, saleOptions(mismatch));
  assert.ok(reused.invalidRows > 0);
});

test("role, subscription, cross-cafe branch and job isolation, and client write rules", async () => {
  const csv = "name,phone\nGuest,9811111234";
  assert.equal((await upload("customers", csv, { who: "staff", branchId: "" })).status, 403);
  assert.equal((await upload("customers", csv, { who: "outsider", branchId: "" })).status, 403);
  assert.equal((await upload("customers", csv, { who: "outsider", cafeId: ids.outside, branchId: "" })).status, 403);
  assert.equal((await upload("sales", sales, { branchId: ids.outside })).status, 403);
  assert.equal((await upload("customers", csv, { fileName: "test.xlsx", branchId: "" })).status, 415);
  assert.equal((await upload("customers", csv, { mime: "application/pdf", branchId: "" })).status, 415);
  assert.equal((await upload("customers", "name,phone\n\"bad quote,9811111234", { branchId: "" })).status, 400);
  const uploaded = await job(upload("customers", csv, { branchId: "" }));
  assert.equal((await action(uploaded, "validate", { options: uploaded.options }, "staff")).status, 403);
  assert.equal((await request(`/api/imports?cafeId=${ids.cafe}&jobId=${uploaded.id}`, { who: "outsider" })).status, 403);
  const firestore = accounts.owner.firestore;
  for (const collection of ["orders", "bills", "inventoryTransactions", "importJobs"]) {
    await assert.rejects(setDoc(doc(firestore, collection, "spoofed-import"), { cafeId: ids.cafe, source: "import", status: "completed" }),
      { code: "permission-denied" });
  }
  await assert.rejects(getDocFromServer(doc(firestore, "importJobs", uploaded.id)), { code: "permission-denied" });
});

test("customer CSV imports contact details, handles existing phones, and retains editable records", async () => {
  const csv = "name,phone,email,total_spent\nExisting customer,9812345678,legacy@example.test,90000\nNew customer,9800000001,new@example.test,80000";
  const ready = await validate(await job(upload("customers", csv, { branchId: "" })));
  assert.equal(ready.preview.customersMatched, 1);
  assert.equal(ready.preview.customersToCreate, 1);
  const completed = await run(ready);
  assert.equal(completed.importedRows, 1);
  assert.equal(completed.skippedRows, 1);
  const imported = (await imports("customers")).docs[0];
  assert.equal(imported.get("phoneNumber"), "+9779800000001");
  assert.equal(imported.get("totalSpentNpr"), 0);
  assert.equal(imported.get("email"), "new@example.test");
  const clientRecord = doc(accounts.owner.firestore, "customers", imported.id);
  const { serverTimestamp } = await import("firebase/firestore");
  await assert.rejects(updateDoc(clientRecord, { name: "Bypassed customer endpoint", updatedAt: serverTimestamp() }), { code: "permission-denied" });
  await ok(request("/api/customers", { body: { cafeId: ids.cafe, action: "update", id: imported.id, name: "Updated customer",
    phoneNumber: imported.get("phoneNumber"), email: imported.get("email") } }));
  assert.equal((await imported.ref.get()).get("name"), "Updated customer");
});

test("large imports persist chunk progress and overlapping requests apply every record only once", async () => {
  const csv = ["date,description,category,amount",
    ...Array.from({ length: 25 }, (_, index) => `2026-03-01,Supply ${index},consumables,1.25`)].join("\n");
  const initial = await job(upload("expenses", csv));
  const review = await validate(initial);
  assert.equal(review.unitCount, 25);
  await confirm(review);
  const first = await job(action(review, "process"));
  assert.equal(first.cursor, 12);
  assert.equal(first.status, "importing");
  assert.equal((await job(request(`/api/imports?cafeId=${ids.cafe}&jobId=${first.id}`))).cursor, 12);
  await Promise.all([job(action(review, "process")), job(action(review, "process"))]);
  const final = await job(action(review, "process"));
  assert.equal(final.status, "completed");
  assert.equal(final.importedRows, 25);
  assert.equal((await aggregate("analyticsProfit", ids.main, "daily", "2026-03-01").get()).get("totalExpensePaisa"), 3125);
});

test("explicit line discounts backfill per-product discounts and count repeated products once", async () => {
  const csv = [
    "date,time,order_number,bill_number,item,qty,rate,discount,total,order_type,payment,phone,customer_name",
    "2026-04-02,22:30Z,L-1,LB-1,Latte,1,100,10,90,pickup,card,9800000002,New Patron",
    "2026-04-02,,,LB-1,Latte,1,125,25,100,,,,",
  ].join("\n");
  const uploaded = await job(upload("sales", csv));
  const options = { ...uploaded.options, discountMode: "line", totalMode: "line", createCustomers: true };
  assert.equal((await action(uploaded, "validate", { options: { ...options, mapping: { ...options.mapping, quantity: options.mapping.price } } })).status, 400);
  const review = await validate(uploaded, options);
  assert.equal(review.status, "ready");
  assert.equal(review.preview.orders, 1);
  assert.equal(review.preview.from, "2026-04-03");
  assert.equal(review.preview.customersToCreate, 1);
  const productRef = aggregate("analyticsProducts", ids.main, ids.latte);
  const before = await productRef.get();
  const done = await run(review);
  const after = await productRef.get();
  assert.equal(after.get("orderCount") - (before.get("orderCount") ?? 0), 1);
  assert.equal(after.get("discountAllocatedPaisa") - (before.get("discountAllocatedPaisa") ?? 0), 3500);
  assert.equal(done.importedRows, 2);
  assert.equal(done.importedRecords, 1);
  const order = (await imports("orders")).docs.find((record) => record.get("importJobId") === done.id);
  assert.deepEqual(order.get("sourceRows"), [2, 3]);
  assert.deepEqual(order.get("items").map((item) => item.discountAllocatedNpr), [10, 25]);
  assert.equal(order.get("totalNpr"), 190);
  assert.equal((await db.doc(`customers/${order.get("customerId")}`).get()).get("totalSpentNpr"), 190);
});

test("a conflict discovered after confirmation is reported without blocking the next record", async () => {
  const csv = `date,description,category,amount,reference\n${date},=1+1,rent,10,C-1\n${date},Next expense,other,1,C-2`;
  const initial = await validate(await job(upload("expenses", csv)));
  const competing = await validate(await job(upload("expenses", csv.replace(",10,C-1", ",11,C-1").split("\n").slice(0, 2).join("\n"))));
  await confirm(initial);
  assert.equal((await run(competing)).importedRows, 1);
  const done = await job(action(initial, "process"));
  assert.equal(done.status, "completed_with_errors");
  assert.equal(done.importedRows, 1);
  assert.equal(done.failedRows, 1);
  assert.equal(done.errors[0].row, 2);
  assert.match(done.errors[0].message, /different values/);
  const expenses = (await imports("expenses")).docs;
  assert.equal(expenses.find((record) => record.get("importJobId") === competing.id).get("description"), "=1+1");
  assert.equal(expenses.find((record) => record.get("importJobId") === initial.id).get("description"), "Next expense");
});

test("four-column historical sales reconcile both adjustment directions, import once, and feed scoped performance", async () => {
  const source = [
    "Time,Customer,Items,Total",
    `${date} 09:10,Unknown (unknown),Americano S x1 (Rs. 165),165`,
    `${date} 2:20 PM,Maya Import (9801234321),Americano S x2 (Rs. 165) | Surya light x2 (Rs. 30),350`,
    `${date}T07:20Z,Named Guest,Latte x1 (Rs. 100),120`,
  ].join("\n");
  // Use a branch that has no other sales on this date.
  const first = await job(upload("sales", source, { branchId: "" }));
  assert.deepEqual(first.options.mapping, { time: 0, customer: 1, items: 2, total: 3 });
  assert.equal((await action(first, "validate", { options: first.options })).status, 400);
  assert.equal((await action(first, "validate", { options: simpleOptions(first, ids.outside) })).status, 403);
  const review = await validate(first, { ...first.options, createCustomers: true,
    saleDefaults: { ...first.options.saleDefaults, branchId: ids.annex } });
  assert.equal(review.status, "ready");
  assert.equal(review.preview.orders, 3);
  assert.equal(review.preview.customersToCreate, 1);
  const [walkIn, named, increase] = review.preview.rows.map(({ sale }) => sale);
  assert.equal(walkIn.customer, null);
  assert.equal(walkIn.adjustmentNpr, 0);
  assert.equal(named.customer, "Maya Import");
  assert.deepEqual(named.items, [{ name: "Americano S", quantity: 2, unitPriceNpr: 165 }, { name: "Surya light", quantity: 2, unitPriceNpr: 30 }]);
  assert.equal(named.subtotalNpr, 390);
  assert.equal(named.reportedTotalNpr, 350);
  assert.equal(named.adjustmentNpr, 40);
  assert.equal(named.occurred, new Date(`${date}T14:20:00+05:45`).toISOString());
  assert.equal(increase.adjustmentNpr, -20);
  assert.equal(increase.customer, "Named Guest");
  const stockBefore = (await stock.get()).get("currentQuantityMilli");
  const ledgerBefore = (await imports("inventoryTransactions")).size;
  const daily = aggregate("analyticsDaily", ids.annex, date);
  const priorSales = (await daily.get()).get("netSalesPaisa") ?? 0;
  const firstDuplicate = await job(upload("sales", source.replaceAll("\n", "\r\n"), { fileName: "renamed.csv" }));
  const concurrent = await validate(firstDuplicate, { ...firstDuplicate.options, createCustomers: true,
    saleDefaults: { ...firstDuplicate.options.saleDefaults, branchId: ids.annex } });
  const completed = await Promise.all([run(review), run(concurrent)]);
  assert.equal(completed.reduce((sum, result) => sum + result.importedRows, 0), 3);
  assert.equal(completed.reduce((sum, result) => sum + result.skippedRows, 0), 3);
  const third = await job(upload("sales", source));
  const repeat = await validate(third, simpleOptions(third, ids.main));
  assert.equal(repeat.preview.duplicates, 3);
  assert.equal((await run(repeat)).skippedRows, 3);
  const afterImport = (await imports("bills")).docs.filter((bill) => bill.get("historicalAdjustmentNpr") !== undefined);
  assert.equal(afterImport.length, 3);
  assert.equal((await imports("orders")).docs.filter((order) => order.get("historicalAdjustmentNpr") !== undefined).length, 3);
  const [discounted] = afterImport.filter((bill) => bill.get("discountNpr") === 40);
  assert.ok(afterImport.every((bill) => bill.get("paymentMethod") === "unknown" && bill.get("orderType") === "unknown"
    && bill.get("paymentStatus") === "paid"));
  assert.equal(discounted.get("totalNpr"), 350);
  assert.equal(discounted.get("items")[0].unitPriceNpr, 165);
  assert.equal(discounted.get("items").reduce((sum, item) => sum + Math.round(item.lineTotalNpr * 100), 0), 35000);
  assert.equal(afterImport.find((bill) => bill.get("totalNpr") === 120).get("customerId"), null);
  const customer = await db.doc(`customers/${discounted.get("customerId")}`).get();
  assert.equal(customer.get("totalOrders"), 1);
  assert.equal((await aggregate("analyticsCustomers", ids.annex, customer.id).get()).get("totalSpentPaisa"), 35000);
  assert.equal((await daily.get()).get("netSalesPaisa"), priorSales + 63500);
  assert.equal((await stock.get()).get("currentQuantityMilli"), stockBefore);
  assert.equal((await imports("inventoryTransactions")).size, ledgerBefore);

  const expenseDate = new Date(`${date}T00:00:00+05:45`);
  const expenses = db.collection("expenses");
  const sharedBefore = (await expenses.where("cafeId", "==", ids.cafe).where("branchId", "==", null).get()).docs
    .filter((record) => record.get("expenseDate").toMillis() >= expenseDate.getTime()
      && record.get("expenseDate").toMillis() < expenseDate.getTime() + 86_400_000)
    .reduce((sum, record) => sum + Math.round(record.get("amountNpr") * 100), 0);
  await Promise.all([[null, 123], [ids.annex, 17], [ids.main, 5], [ids.outside, 9000]].map(([branchId, amountNpr]) =>
    expenses.add({ cafeId: branchId === ids.outside ? ids.outside : ids.cafe, branchId, amountNpr, expenseDate })));
  const destination = "/api/analytics/performance";
  const body = { cafeId: ids.cafe, preset: "custom", from: date, through: date };
  const annex = await ok(request(destination, { body: { ...body, branchId: ids.annex } }));
  const all = await ok(request(destination, { body }));
  assert.equal(annex.totals.netSalesPaisa, priorSales + 63500);
  assert.equal(annex.totals.expensesPaisa, 1700);
  assert.equal(annex.totals.salesLessExpensesPaisa, annex.totals.netSalesPaisa - 1700);
  assert.equal(annex.totals.grossProfitPaisa, null);
  assert.equal(annex.granularity, "hourly");
  assert.equal(annex.trend.find(({ key }) => key.endsWith("T14")).netSalesPaisa, 35000);
  assert.equal(annex.trend.find(({ key }) => key.endsWith("Tdate")).expensesPaisa, 1700);
  assert.equal(annex.topCustomer.name, "Maya Import");
  assert.equal(annex.bestProduct.name, "Americano S");
  const main = await ok(request(destination, { body: { ...body, branchId: ids.main } }));
  assert.equal(all.totals.expensesPaisa, main.totals.expensesPaisa + annex.totals.expensesPaisa + sharedBefore + 12300);
  assert.equal((await request(destination, { body, who: "outsider" })).status, 403);
  assert.equal((await request(destination, { body: { ...body, branchId: ids.outside } })).status, 403);
  assert.equal((await request(destination, { body, who: "staff" })).status, 403);
  assert.equal((await request(destination, { body: { ...body, branchId: ids.main }, who: "staff" })).status, 403);
});

test("four-column imports report malformed items and dates and enforce import access", async () => {
  const source = `Time,Customer,Items,Total\n2026-02-30 10:00,,Latte x1 (Rs. 100),100\n${date} 09:00,,Latte from menu,120`;
  const uploaded = await job(upload("sales", source));
  const ready = await validate(uploaded, simpleOptions(uploaded));
  assert.equal(ready.status, "failed");
  assert.equal(ready.invalidRows, 2);
  assert.match(ready.preview.issues[0].message, /valid date/);
  assert.match(ready.preview.issues[1].message, /Malformed item/);
  assert.equal((await upload("sales", source, { who: "staff" })).status, 403);
  assert.equal((await upload("sales", source, { who: "outsider" })).status, 403);
  assert.equal((await action(ready, "confirm", { confirmed: true, revision: ready.revision })).status, 409);
  const origin = process.env.TABLE_TEST_ORIGIN ?? "http://127.0.0.1:3012";
  const response = await fetch(`${origin}/api/imports?action=upload`, { method: "POST", body: source });
  assert.equal(response.status, 401);
});

test("four-column review pages expose all parsed rows even when another row is invalid", async () => {
  const source = ["Time,Customer,Items,Total",
    ...Array.from({ length: 14 }, (_, index) => `${date} 10:00,,Item ${index + 1} x1 (NPR 25),25`),
    `${date} 10:00,,Unparseable,10`,
  ].join("\n");
  const uploaded = await job(upload("sales", source));
  const review = await validate(uploaded, simpleOptions(uploaded));
  assert.equal(review.status, "failed");
  assert.equal(review.preview.normalizedCount, 14);
  assert.equal(review.preview.rows.length, 12);
  const url = `/api/imports?cafeId=${ids.cafe}&jobId=${review.id}&preview=1`;
  const page = await ok(request(url));
  assert.deepEqual(page.rows.map(({ sale }) => sale.items[0].name), ["Item 13", "Item 14"]);
  assert.equal((await request(url, { who: "outsider" })).status, 403);
  assert.equal((await request(url.replace("preview=1", "preview=2"))).status, 404);
});

test("historical classifications are scoped, reviewable, paid, and idempotent", async () => {
  const branchId = `${ids.annex}-classified`;
  await db.doc(`branches/${branchId}`).set({ cafeId: ids.cafe, name: "Classification test", status: "active" });
  const baseRows = [
    `${date} 10:00,Guest A,Latte x1 (NPR 100),100`,
    `${date} 10:15,Guest B,Latte x2 (NPR 100),200`,
    `${date} 10:30,Guest C,Latte x3 (NPR 100),300`,
    `${date} 10:45,Guest D,Latte x4 (NPR 100),400`,
  ];
  const header = "Time,Customer,Items,Total";
  const source = [
    `${header},Payment Method,Order Type`,
    `${baseRows[0]},Cash,Dine In`,
    `${baseRows[1]},eSewa,Takeaway`,
    `${baseRows[2]},,`,
    `${baseRows[3]},Mixed tender,Unknown / Not recorded`,
  ].join("\n");
  const uploadJob = await job(upload("sales", source, { branchId }));
  assert.deepEqual(uploadJob.options.saleDefaults, { branchId, paymentMethod: "unknown", orderType: "unknown" });
  const review = await validate(uploadJob);
  assert.equal(review.status, "ready");
  assert.deepEqual(review.preview.rows.map(({ sale }) => sale.classification.values), [
    { paymentMethod: "cash", orderType: "dine_in" },
    { paymentMethod: "digital_wallet", orderType: "takeaway" },
    { paymentMethod: "unknown", orderType: "unknown" },
    { paymentMethod: "unknown", orderType: "unknown" },
  ]);
  const [cash, wallet, unknown, overridden] = review.preview.rows.map(({ sale }) => sale.classification.key);
  const options = { ...review.options, saleOverrides: { [overridden]: { paymentMethod: "qr_bank", orderType: "dine_in" } } };
  assert.equal((await action(review, "validate", { options, revision: review.revision }, "staff")).status, 403);
  assert.equal((await action(review, "validate", { options, revision: review.revision }, "outsider")).status, 403);
  assert.equal((await action(review, "validate", { options, revision: "stale-review" })).status, 409);
  assert.equal((await action(review, "validate", { options: {
    ...options, saleOverrides: { [overridden]: { paymentMethod: "unpaid" } },
  } })).status, 400);
  const updated = await job(action(review, "validate", { options, revision: review.revision }));
  assert.equal((await action(review, "confirm", { confirmed: true, revision: review.revision })).status, 409);
  assert.equal((await run(updated)).importedRows, 4);

  const bills = await db.getAll(...[cash, wallet, unknown, overridden].map((key) => db.doc(`bills/import-${key}`)));
  assert.deepEqual(bills.map((bill) => bill.get("paymentMethod")), ["cash", "digital_wallet", "unknown", "qr_bank"]);
  assert.deepEqual(bills.map((bill) => bill.get("orderType")), ["dine_in", "takeaway", "unknown", "dine_in"]);
  assert.equal(bills[3].get("originalPaymentMethod"), "Mixed tender");
  assert.equal(bills[2].get("paymentStatus"), "paid");
  const paidOrder = await db.doc(`orders/${bills[2].id}`).get();
  assert.equal(paidOrder.get("status"), "completed");
  assert.equal(paidOrder.get("paymentStatus"), "paid");
  assert.equal((await getDocFromServer(doc(accounts.owner.firestore, "bills", bills[2].id))).get("paymentMethod"), "unknown");
  await assert.rejects(getDocFromServer(doc(accounts.outsider.firestore, "bills", bills[2].id)), { code: "permission-denied" });
  await assert.rejects(updateDoc(doc(accounts.owner.firestore, "bills", bills[2].id), { paymentMethod: "cash" }), { code: "permission-denied" });
  for (const rollup of [aggregate("analyticsDaily", branchId, date), aggregate("analyticsMonthly", branchId, date.slice(0, 7))]) {
    const data = (await rollup.get()).data();
    assert.equal(data.orderCount, 4);
    assert.equal(data.billCount, 4);
    assert.equal(data.netSalesPaisa, 100000);
    assert.equal(data.takeawaySalesPaisa, 20000);
    assert.equal(data.dineInSalesPaisa, 50000);
    assert.equal(data.unknownOrderTypeCount, 1);
    assert.equal(data.unknownOrderTypeSalesPaisa, 30000);
    assert.deepEqual(data.payments, {
      cash: { salesPaisa: 10000, orderCount: 1 },
      digital_wallet: { salesPaisa: 20000, orderCount: 1 },
      qr_bank: { salesPaisa: 40000, orderCount: 1 },
      unknown: { salesPaisa: 30000, orderCount: 1 },
    });
  }
  const performance = await ok(request("/api/analytics/performance", {
    body: { cafeId: ids.cafe, branchId, preset: "custom", from: date, through: date },
  }));
  assert.equal(performance.totals.orders, 4);
  assert.equal(performance.totals.averageOrderPaisa, 25000);
  assert.equal(performance.sales.payments.unknown.salesPaisa, 30000);
  assert.equal(performance.sales.unknownOrderTypeSalesPaisa, 30000);
  const repeat = await validate(await job(upload("sales", [header, ...baseRows].join("\n"), { branchId })));
  assert.equal(repeat.preview.duplicates, 4);
  assert.ok(repeat.preview.rows.every(({ sale }) => sale.classification.alreadyImported));
  assert.equal((await run(repeat)).skippedRows, 4);
  assert.equal((await aggregate("analyticsDaily", branchId, date).get()).get("netSalesPaisa"), 100000);
});

test("live order and checkout endpoints reject historical unknown classifications", async () => {
  const draft = { cafeId: ids.cafe, branchId: ids.main, customerId: null, items: [{ menuItemId: ids.latte, quantity: 1, unitPriceNpr: 600 }] };
  for (const [path, classification, message] of [
    ["/api/sales/open", { orderType: "unknown" }, /valid order type/i],
    ["/api/sales", { orderType: "unknown", paymentMethod: "cash" }, /valid order type/i],
    ["/api/sales", { orderType: "takeaway", paymentMethod: "unknown" }, /choose a payment method/i],
  ]) {
    const result = await request(path, { body: { ...draft, ...classification } });
    assert.equal(result.status, 400);
    assert.match(result.data.message, message);
  }
});

test("a 481-order export with four columns imports a complete paid history", { timeout: 120_000 }, async () => {
  const branchId = `${ids.annex}-481`;
  await db.doc(`branches/${branchId}`).set({ cafeId: ids.cafe, name: "Volume test", status: "active" });
  const source = ["Time,Customer,Items,Total",
    ...Array.from({ length: 481 }, () => `${date} 10:00,,Latte x2 (NPR 100),200`),
  ].join("\n");
  const review = await validate(await job(upload("sales", source, { branchId })));
  assert.equal(review.preview.normalizedCount, 481);
  assert.equal(review.preview.orders, 481);
  const lastPage = await ok(request(`/api/imports?cafeId=${ids.cafe}&jobId=${review.id}&preview=40`));
  assert.equal(lastPage.rows.length, 1);
  const completed = await run(review);
  assert.equal(completed.status, "completed");
  assert.equal(completed.importedRows, 481);
  const daily = (await aggregate("analyticsDaily", branchId, date).get()).data();
  assert.equal(daily.orderCount, 481);
  assert.equal(daily.billCount, 481);
  assert.equal(daily.unknownOrderTypeCount, 481);
  assert.equal(daily.netSalesPaisa, 9620000);
  assert.deepEqual(daily.payments, { unknown: { orderCount: 481, salesPaisa: 9620000 } });
});

function groupedDateRow(date, time, sourceNumber, total) {
  return [date, time, sourceNumber, sourceNumber + "-B", "Old Main", "Latte", "", 1, 100, 0, total,
    ...Array(8).fill("")].join(",");
}

test("future sales cannot be confirmed in either CSV format, including times with explicit offsets", async () => {
  const nextDay = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const farTomorrow = new Date(Date.now() + 172_800_000).toISOString().slice(0, 10);
  const salesBefore = (await imports("bills")).size;
  for (const [source, options, expectedInvalidRows] of [
    [`Time,Customer,Items,Total\n${farTomorrow}T12:00Z,Guest,Latte x1 (Rs. 100),100`, (uploaded) => ({
      ...uploaded.options, saleDefaults: { ...uploaded.options.saleDefaults, branchId: ids.main },
    }), 1],
    [[sales.split("\r\n")[0],
      groupedDateRow(nextDay, "23:59-12:00", "FUTURE", 200),
      groupedDateRow(nextDay, "", "FUTURE", 200)].join("\r\n"), saleOptions, 2],
  ]) {
    const uploaded = await job(upload("sales", source));
    const reviewed = await validate(uploaded, options(uploaded));
    assert.equal(reviewed.status, "failed");
    assert.equal(reviewed.invalidRows, expectedInvalidRows);
    assert.match(reviewed.preview.issues.find(({ status }) => status === "error").message, /cannot be dated in the future/);
    assert.equal((await action(reviewed, "confirm", { confirmed: true, revision: reviewed.revision })).status, 409);
  }
  assert.equal((await imports("bills")).size, salesBefore);
});

test("a timezone offset can move valid historical sales to the next Nepal business day in either CSV format", async () => {
  const sourceDay = new Date(Date.parse(date) - 86_400_000).toISOString().slice(0, 10);
  const expected = new Date(`${sourceDay}T18:20:00Z`).toISOString();
  const simple = await job(upload("sales", `Time,Customer,Items,Total\n${sourceDay}T18:20Z,Guest,Latte x1 (Rs. 100),100`));
  const grouped = await job(upload("sales", [sales.split("\r\n")[0],
    groupedDateRow(sourceDay, "18:20Z", "OFFSET", 100)].join("\r\n")));
  for (const reviewed of [
    await validate(simple, { ...simple.options, saleDefaults: { ...simple.options.saleDefaults, branchId: ids.main } }),
    await validate(grouped, saleOptions(grouped)),
  ]) {
    assert.equal(reviewed.status, "ready");
    assert.equal(reviewed.preview.rows[0].sale.occurred, expected);
    assert.equal(reviewed.preview.rows[0].date, date);
  }
});

test("finalization rejects an old staged review containing a future sale without changing paid totals", async () => {
  const csv = `Time,Customer,Items,Total\n${date}T01:59Z,Staged Guest,Latte x1 (Rs. 63),63`;
  const uploaded = await job(upload("sales", csv));
  const reviewed = await validate(uploaded, { ...uploaded.options,
    saleDefaults: { ...uploaded.options.saleDefaults, branchId: ids.main } });
  assert.equal(reviewed.status, "ready");
  // Emulate a review created before the cutoff guard, using only synthetic local data.
  const staged = db.doc(`importJobs/${reviewed.id}/reviews/${reviewed.revision}/importRecords/0`);
  const rows = JSON.parse((await staged.get()).get("json"));
  assert.equal(rows.length, 1);
  rows[0].occurred = new Date(Date.now() + 172_800_000).toISOString();
  rows[0].date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kathmandu" }).format(new Date(rows[0].occurred));
  await staged.update({ json: JSON.stringify(rows) });
  const rollup = aggregate("analyticsDaily", ids.main, rows[0].date);
  const [billsBefore, ordersBefore, futureBefore] = await Promise.all([imports("bills"), imports("orders"), rollup.get()]);
  const result = await run(reviewed);
  assert.equal(result.status, "completed_with_errors");
  assert.equal(result.failedRows, 1);
  assert.equal(result.importedRecords, 0);
  assert.match(result.errors[0].message, /cannot be dated in the future/);
  assert.equal((await imports("bills")).size, billsBefore.size);
  assert.equal((await imports("orders")).size, ordersBefore.size);
  assert.deepEqual((await rollup.get()).data(), futureBefore.data());
  assert.equal((await db.doc(`bills/import-${rows[0].key}`).get()).exists, false);
  assert.equal((await job(action(result, "process"))).failedRows, 1);
});
