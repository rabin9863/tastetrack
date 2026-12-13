import { costRollup } from "../helpers/financial-fixtures.mjs";
import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { initializeApp as initializeAdminApp, deleteApp as deleteAdminApp } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { getFirestore as getAdminFirestore } from "firebase-admin/firestore";
import { initializeApp, deleteApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { connectFirestoreEmulator, doc, getDocFromServer, getFirestore, terminate } from "firebase/firestore";

const projectId = "demo-tastetrack";
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
const origin = new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3012");
if (!/^127[.]0[.]0[.]1:\d+$/.test(authHost ?? "") || !/^127[.]0[.]0[.]1:\d+$/.test(firestoreHost ?? "")
  || origin.hostname !== "127.0.0.1" || origin.protocol !== "http:") {
  throw new Error("Run analytics browser tests with localhost Firebase emulators and the emulator-configured Next.js app.");
}

const app = initializeAdminApp({ projectId });
const db = getAdminFirestore(app);
const serial = randomUUID().slice(0, 8);
const ids = Object.fromEntries(["cafe", "main", "annex", "empty", "starter", "latte", "maya", "nima", "staff", "milk", "beans"]
  .map((key) => [key, `analytics-browser-${serial}-${key}`]));
const password = "Synthetic-Analytics-19!";
const profiles = {};
const now = new Date();
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kathmandu" }).format(now);
const shift = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const yesterday = shift(today, -1);
const weekStart = shift(today, -6);

async function account(key, cafeId, planId, branchIds) {
  const email = `${serial}-${key}@example.invalid`;
  const name = key === "owner" ? "Analytics Owner" : "Starter Owner";
  const { uid } = await getAdminAuth(app).createUser({ email, password, displayName: name });
  profiles[key] = { email, uid };
  await Promise.all([
    db.doc(`users/${uid}`).set({ uid, email, displayName: name, status: "active", createdAt: now, updatedAt: now }),
    db.doc(`cafeMemberships/${cafeId}__${uid}`).set({ cafeId, userId: uid, status: "active", role: "cafe_owner", branchIds }),
    db.doc(`cafes/${cafeId}`).set({ name: key === "owner" ? "Juniper Cafe" : "New Cafe", ownerUserId: uid, status: "active" }),
    db.doc(`subscriptions/${cafeId}`).set({ cafeId, planId, status: "active", startDate: now }),
  ]);
}

function sales(branchId, businessDate, grossSalesPaisa, netSalesPaisa, orderCount, linked, takeawaySalesPaisa, takeawayOrderCount, payments) {
  return {
    cafeId: ids.cafe, branchId, businessDate, grossSalesPaisa, netSalesPaisa, orderCount, billCount: orderCount,
    itemQuantity: orderCount * 2, discountPaisa: grossSalesPaisa - netSalesPaisa, customerLinkedOrderCount: linked,
    walkInOrderCount: orderCount - linked, dineInSalesPaisa: netSalesPaisa - takeawaySalesPaisa,
    dineInOrderCount: orderCount - takeawayOrderCount, takeawaySalesPaisa, takeawayOrderCount, payments,
    createdAt: now, updatedAt: now,
  };
}

function profit(branchId, periodKey, revenuePaisa, estimatedFoodCostPaisa, totalExpensePaisa) {
  return { cafeId: ids.cafe, periodType: "daily",
    ...costRollup(branchId, periodKey, revenuePaisa, estimatedFoodCostPaisa, branchId === ids.annex ? 1 : 0),
    estimatedGrossProfitPaisa: revenuePaisa - estimatedFoodCostPaisa, totalExpensePaisa,
    estimatedOperatingResultPaisa: revenuePaisa - totalExpensePaisa, expenseByCategoryPaisa: { rent: totalExpensePaisa }, updatedAt: now };
}

test.beforeAll(async () => {
  await Promise.all([account("owner", ids.cafe, "growth", [ids.main, ids.annex, ids.empty]),
    account("starter", ids.starter, "starter", [ids.starter])]);
  const batch = db.batch();
  for (const [id, cafeId, name, isPrimary] of [[ids.main, ids.cafe, "Main", true], [ids.annex, ids.cafe, "Annex", false],
    [ids.empty, ids.cafe, "Empty branch", false], [ids.starter, ids.starter, "Primary branch", true]]) {
    batch.set(db.doc(`branches/${id}`), { cafeId, name, isPrimary, status: "active", createdAt: now, updatedAt: now });
  }
  const put = (name, key, values) => batch.set(db.collection(name).doc(`${serial}-${key}`), values);
  put("analyticsDaily", "main-today", sales(ids.main, today, 130000, 125000, 5, 3, 75000, 3,
    { cash: { salesPaisa: 80000, orderCount: 3 }, qr_bank: { salesPaisa: 45000, orderCount: 2 } }));
  put("analyticsDaily", "main-yesterday", sales(ids.main, yesterday, 100000, 100000, 4, 2, 25000, 1,
    { cash: { salesPaisa: 100000, orderCount: 4 } }));
  put("analyticsDaily", "main-weekstart", sales(ids.main, weekStart, 30000, 30000, 1, 0, 0, 0,
    { cash: { salesPaisa: 30000, orderCount: 1 } }));
  put("analyticsDaily", "annex-today", sales(ids.annex, today, 47000, 45000, 2, 1, 15000, 1,
    { cash: { salesPaisa: 45000, orderCount: 2 } }));
  put("analyticsHourly", "main-hour", { cafeId: ids.cafe, branchId: ids.main, businessDate: today, hourKey: `${today}T14`,
    hour: 14, orderCount: 2, netSalesPaisa: 50000, itemQuantity: 3 });
  put("analyticsProfit", "main-profit", profit(ids.main, today, 125000, 50000, 19000));
  put("analyticsProfit", "annex-profit", profit(ids.annex, today, 45000, 25000, 16000));
  put("analyticsProfit", "shared-expenses", profit(null, today, 0, 0, 11000));
  put("analyticsProfit", "prior-profit", profit(ids.main, yesterday, 100000, 40000, 10000));
  for (const [key, branchId, expenseDay, amountNpr] of [["main", ids.main, today, 190], ["annex", ids.annex, today, 160],
    ["shared", null, today, 110], ["main-prior", ids.main, yesterday, 100]]) {
    put("expenses", `expense-${key}`, { cafeId: ids.cafe, branchId, amountNpr, expenseDate: new Date(`${expenseDay}T00:00:00+05:45`) });
  }
  const previousMonthEnd = shift(`${today.slice(0, 7)}-01`, -1);
  put("expenses", "expense-last-month", { cafeId: ids.cafe, branchId: ids.main, amountNpr: 50,
    expenseDate: new Date(`${previousMonthEnd}T00:00:00+05:45`), category: "rent" });
  put("analyticsProfit", "previous-month", { ...profit(ids.main, previousMonthEnd.slice(0, 7), 20000, 8000, 5000), periodType: "monthly" });
  for (const [index, name, unitsSold] of [[0, "Latte", 35], [1, "Cake", 8],
    ...Array.from({ length: 19 }, (_, index) => [index + 2, `Product ${index + 2}`, 1])]) {
    put("analyticsProducts", `product-${index}`, {
      cafeId: ids.cafe, branchId: ids.main, menuItemId: index === 0 ? ids.latte : `product-${index}`, nameSnapshot: name,
      categoryId: "coffee", unitsSold, orderCount: unitsSold, revenuePaisa: unitsSold * 10000,
      estimatedCostPaisa: unitsSold * 3000, estimatedProfitPaisa: unitsSold * 7000, unknownCostUnits: 0, discountAllocatedPaisa: 0,
    });
  }
  for (const [id, name, totalSpentPaisa, totalVisits, lastVisitAt] of [[ids.maya, "Maya", 90000, 3, new Date(now.getTime() - 3600000)],
    [ids.nima, "Nima", 30000, 1, now]]) {
    batch.set(db.doc(`customers/${id}`), { cafeId: ids.cafe, name, status: "active" });
    put("analyticsCustomers", id, { cafeId: ids.cafe, branchId: ids.main, customerId: id, totalSpentPaisa, totalVisits,
      totalOrders: totalVisits, lastVisitAt });
  }
  batch.set(db.doc(`staffProfiles/${ids.staff}`), { cafeId: ids.cafe, displayName: "Sushil", employmentStatus: "active" });
  put("analyticsStaff", "staff", { cafeId: ids.cafe, branchId: ids.main, staffProfileId: ids.staff, orderCount: 4, netSalesPaisa: 90000,
    itemQuantity: 6, discountPaisa: 3000, dineInOrders: 3, takeawayOrders: 1 });
  for (const [id, name, unit, wasteCostPaisa, wastedQuantityMilli] of [[ids.milk, "Milk", "ml", 14000, 125000],
    [ids.beans, "Coffee Beans", "g", 2000, 25000]]) {
    batch.set(db.doc(`inventoryItems/${id}`), { cafeId: ids.cafe, name, unit, status: "active" });
    put("analyticsInventory", id, { cafeId: ids.cafe, branchId: ids.main, inventoryItemId: id, purchasedQuantityMilli: 500000,
      usedQuantityMilli: 250000, wastedQuantityMilli, adjustmentQuantityMilli: -1000, wasteCostPaisa,
      wasteWithoutCostQuantityMilli: id === ids.milk ? 3000 : 0, lastMovementAt: now });
  }
  await batch.commit();
});

test.afterAll(async () => {
  await db.terminate();
  await deleteAdminApp(app);
});

async function login(page, target, user = "owner") {
  await page.goto(`/login?next=${encodeURIComponent(target)}`);
  await page.getByRole("textbox", { name: "Email" }).fill(profiles[user].email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === target);
}

function metric(container, label) {
  return container.locator("dt").filter({ hasText: new RegExp(`^${label}$`) }).locator("..");
}

test("overview compares all five KPIs by period, scopes expenses, and handles empty data", async ({ page }) => {
  await login(page, "/dashboard");
  const performance = page.getByRole("region", { name: "Business Performance Dashboard" });
  const branch = page.getByLabel("Performance branch");
  const period = page.getByLabel("Performance period");
  const trend = page.getByRole("region", { name: "Financial trend", exact: true });
  await expect(branch).toHaveValue("");
  await expect(metric(performance, "Net sales")).toContainText("NPR 1,700");
  await expect(metric(performance, "Recorded expenses")).toContainText("NPR 460");
  await expect(metric(performance, "Net sales less recorded expenses")).toContainText("NPR 1,240");
  await expect(metric(performance, "Average order value")).toContainText("NPR 242.86");
  await expect(metric(performance, "Orders")).toContainText("7");
  await expect(performance.getByText("Estimated gross profit", { exact: true })).toHaveCount(0);
  await expect(performance.getByText(/Some sold units have no cost estimate/)).toBeVisible();
  await expect(trend).toContainText("hourly sales coverage is incomplete");
  await branch.selectOption(ids.main);
  await expect(metric(performance, "Net sales")).toContainText("NPR 1,250");
  await expect(metric(performance, "Net sales")).toContainText("Previous NPR 1,000");
  await expect(metric(performance, "Net sales")).toContainText("Change +NPR 250 (+25.0%)");
  await expect(metric(performance, "Recorded expenses")).toContainText("Change +NPR 90 (+90.0%)");
  await expect(metric(performance, "Estimated gross profit")).toContainText("NPR 750");
  await expect(metric(performance, "Estimated food cost")).toContainText("NPR 500");
  await expect(metric(performance, "Average order value")).toContainText("NPR 250");
  await period.selectOption("last-7-days");
  await trend.getByText("View chart data").click();
  await expect(trend.locator("tbody tr")).toHaveCount(7);
  for (const value of ["NPR 300", "NPR 1,000", "NPR 1,250"]) {
    await expect(trend.getByText(value, { exact: true }).first()).toBeVisible();
  }
  await branch.selectOption(ids.annex);
  await expect(metric(performance, "Net sales")).toContainText("NPR 450");
  await expect(metric(performance, "Net sales")).toContainText("New");
  await branch.selectOption(ids.empty);
  await expect(metric(performance, "Net sales")).toContainText("NPR 0");
  await expect(performance.getByText("No sales or expenses recorded for this period.")).toBeVisible();
  await branch.selectOption("");
  await expect(metric(performance, "Net sales")).toContainText("NPR 3,000");
  await period.selectOption("custom");
  await page.getByLabel("From", { exact: true }).fill(today);
  await page.getByLabel("To", { exact: true }).fill(yesterday);
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(performance.getByRole("alert")).toContainText("Start date must be on or before the end date.");
  await page.getByLabel("From", { exact: true }).fill(yesterday);
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(metric(performance, "Net sales")).toContainText("NPR 1,000");
  await page.getByRole("link", { name: "Sales analytics" }).first().click();
  await expect(page).toHaveURL(/analytics\/sales/);
  await page.goto("/dashboard");
  await expect(period).toHaveValue("custom");
  await expect(metric(performance, "Net sales")).toContainText("NPR 1,000");
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 920 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await expect(period).toBeVisible();
  }
  await page.setViewportSize({ width: 360, height: 840 });
  await page.screenshot({ path: test.info().outputPath("overview-mobile.png"), fullPage: true });
});

test("sales filters, payments, order modes, custom dates, and hourly totals use recorded buckets", async ({ page }) => {
  await login(page, "/analytics/sales");
  await page.getByLabel("Date range").selectOption("today");
  const payments = page.getByRole("region", { name: "Payment methods" });
  await expect(payments.getByText("Cash", { exact: true })).toBeVisible();
  await expect(payments.getByText("NPR 800", { exact: true })).toBeVisible();
  await expect(payments.getByText("QR / Bank", { exact: true })).toBeVisible();
  await expect(payments.getByText("NPR 450", { exact: true })).toBeVisible();
  const split = page.getByRole("region", { name: "Order types" });
  await expect(split.getByText("NPR 750", { exact: true })).toBeVisible();
  await expect(split.getByText("Takeaway", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Hourly sales", exact: true })).toContainText("Peak hour starts at 2 PM");
  await page.getByLabel("Date range").selectOption("custom");
  await page.getByLabel("Start date").fill(yesterday);
  await page.getByLabel("End date").fill(yesterday);
  await page.getByRole("button", { name: "Apply range" }).click();
  await expect(metric(page.locator("main"), "Net sales")).toContainText("NPR 1,000");
  await expect(page.getByRole("region", { name: "Orders over time" })).toBeVisible();
});

test("product ranking has cursor pages and customers support spend and recency rankings", async ({ page }) => {
  await login(page, "/analytics/products");
  const products = page.getByRole("region", { name: "Product ranking table" });
  await expect(products.getByRole("row").nth(1)).toContainText("Latte");
  await expect(products.getByRole("row").nth(1)).toContainText("NPR 3,500");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(products.getByRole("row")).toHaveCount(2);
  await page.goto("/analytics/customers");
  const lifetime = page.getByRole("region", { name: "Lifetime customer activity" });
  await expect(metric(lifetime, "Returning customers")).toContainText("1");
  await expect(metric(lifetime, "Customer-linked sales")).toContainText("NPR 1,200");
  await expect(metric(lifetime, "Average customer spend")).toContainText("NPR 600");
  await expect(page.getByRole("region", { name: "Top customers table" }).getByRole("row").nth(1)).toContainText("Maya");
  await page.getByLabel("Customer ranking").selectOption("recent");
  await expect(page.getByRole("region", { name: "Recent customers table" }).getByRole("row").nth(1)).toContainText("Nima");
});

test("profit sums a cafe-wide expense once, and staff and stock tables show real records", async ({ page }) => {
  await login(page, "/analytics/profit");
  await page.getByLabel("Date range").selectOption("today");
  await expect(metric(page.locator("main"), "Estimated gross profit")).toContainText("NPR 750");
  await expect(metric(page.locator("main"), "Recorded expenses")).toContainText("NPR 190");
  await page.getByLabel("Analytics branch").selectOption("all");
  await expect(metric(page.locator("main"), "Recorded expenses")).toContainText("NPR 460");
  await expect(metric(page.locator("main"), "Net sales less recorded expenses")).toContainText("NPR 1,240");
  await page.getByText("About profit estimates").click();
  await expect(page.getByText("1 sold unit has no cost estimate.")).toBeVisible();
  await page.getByLabel("Analytics branch").selectOption("current");
  await page.getByLabel("Date range").selectOption("previousMonth");
  await expect(metric(page.locator("main"), "Recorded expenses")).toContainText("NPR 50");
  await page.goto("/analytics/staff");
  await expect(page.getByRole("row", { name: /Sushil/ })).toContainText("NPR 225");
  await page.goto("/analytics/inventory");
  await expect(metric(page.locator("main"), "Recorded waste cost")).toContainText("NPR 160");
  await page.getByLabel("Inventory ranking").selectOption("waste");
  const waste = page.getByRole("region", { name: "Top wasted items table" });
  await expect(waste.getByRole("row").nth(1)).toContainText("Milk");
  await expect(waste.getByRole("row").nth(1)).toContainText("125 ml");
  await expect(waste.getByRole("row").nth(1)).toContainText("3 ml unpriced");
});

test("business insights are deterministic and Starter shows a genuine zero state and plan gating", async ({ page, browser }) => {
  await login(page, "/business-insights");
  await page.getByLabel("Date range").selectOption("today");
  await expect(page.getByRole("heading", { name: "Takeaway generated 60% of net sales." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Latte leads recorded lifetime unit sales." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recorded expenses increased 90.0%." })).toBeVisible();
  await page.getByLabel("Analytics branch").selectOption(ids.empty);
  await expect(page.getByRole("heading", { name: "More transaction history is needed to generate reliable insights." })).toBeVisible();

  const starter = await browser.newPage();
  try {
    await login(starter, "/dashboard", "starter");
    await expect(metric(starter.locator("main"), "Net sales")).toContainText("NPR 0");
    await expect(starter.getByLabel("Performance branch").getByRole("option", { name: "All Branches" })).toHaveCount(1);
    await expect(starter.getByLabel("Performance branch").getByRole("option")).toHaveCount(2);
    await starter.goto("/analytics/customers");
    await expect(starter.getByRole("heading", { name: "Customer analytics is locked" })).toBeVisible();
  } finally {
    await starter.close();
  }
});

test("another cafe cannot read analytics documents or the aggregate summary endpoint", async () => {
  const client = initializeApp({ apiKey: "demo-api-key", projectId }, serial);
  const auth = getAuth(client);
  connectAuthEmulator(auth, `http://${authHost}`, { disableWarnings: true });
  const firestore = getFirestore(client);
  const [host, port] = firestoreHost.split(":");
  connectFirestoreEmulator(firestore, host, Number(port));
  const { user } = await signInWithEmailAndPassword(auth, profiles.starter.email, password);
  try {
    await expect(getDocFromServer(doc(firestore, "analyticsDaily", `${serial}-main-today`))).rejects.toMatchObject({ code: "permission-denied" });
    const token = await user.getIdToken();
    const response = await fetch(new URL("/api/analytics/summary", origin), {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ kind: "customers", cafeId: ids.cafe, branchId: ids.main }),
    });
    expect(response.status).toBe(403);
  } finally {
    await terminate(firestore);
    await deleteApp(client);
  }
});

test("an open analytics workspace applies a subscription downgrade and hides the previous profit view", async ({ page }) => {
  const subscription = db.doc(`subscriptions/${ids.cafe}`);
  try {
    await login(page, "/analytics/profit");
    await page.getByLabel("Date range").selectOption("today");
    await expect(metric(page.locator("main"), "Estimated gross profit")).toContainText("NPR 750");
    await subscription.update({ planId: "starter" });
    await expect(page.getByRole("heading", { name: "Profit analytics is locked" })).toBeVisible();
    await expect(metric(page.locator("main"), "Estimated gross profit")).toHaveCount(0);
    await page.goto("/analytics/sales");
    await page.getByLabel("Date range").selectOption("custom");
    await expect(page.getByLabel("Start date")).toHaveAttribute("min", /\d{4}-\d{2}-\d{2}/);
    await expect(page.getByRole("link", { name: "Profit Analytics" })).toHaveCount(0);
  } finally {
    await subscription.update({ planId: "growth" });
  }
});
