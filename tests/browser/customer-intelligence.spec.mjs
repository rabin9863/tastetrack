import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { importFixture } from "../helpers/import-fixture.mjs";

const { db, accounts, setup, close, ids, password, request, scope, aggregate } = importFixture();
const duplicate = `${ids.cafe}-duplicate`;
const keep = `${ids.cafe}-keep`;
const priced = `${ids.cafe}-priced`;
const drinks = `${ids.cafe}-drinks`;
const risk = `${ids.cafe}-risk`;
const unpriced = `${ids.cafe}-unpriced`;
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kathmandu" }).format(new Date());

test.beforeAll(async () => {
  await setup(["owner"]);
  await db.doc(`subscriptions/${ids.cafe}`).update({ planId: "pro" });
  const now = new Date();
  for (const [id, name] of [[duplicate, "Legacy alias"], [keep, "Canonical customer"]]) {
    await db.doc(`customers/${id}`).set({ cafeId: ids.cafe, name, status: "active", phoneNumber: "+9779891123456", createdAt: now });
  }
  await db.doc(`inventoryItems/${ids.milk}`).update({ estimatedUnitCostNpr: 2.5, createdAt: now });
  await db.doc(`menuItems/${ids.latte}`).update({ createdAt: now, categoryId: drinks });
  await db.doc(`categories/${drinks}`).set({ cafeId: ids.cafe, name: "Coffee", status: "active", sortOrder: 1, createdAt: now });
  await db.doc(`menuItems/${unpriced}`).set({ cafeId: ids.cafe, name: "Unpriced cake", status: "active", trackInventory: false,
    categoryId: drinks, sellingPriceNpr: 100, estimatedCostNpr: null, createdAt: now });
  await db.doc(`menuItems/${priced}`).set({ cafeId: ids.cafe, name: "Standard tea", status: "active", trackInventory: false,
    categoryId: drinks, sellingPriceNpr: 100, estimatedCostNpr: 60, createdAt: now });
  await db.doc(`customers/${risk}`).set({ cafeId: ids.cafe, name: "Occasional visitor", status: "active", createdAt: now });
  await aggregate("analyticsCustomers", ids.main, risk).set({ ...scope, customerId: risk, totalOrders: 7, totalVisits: 7, totalSpentPaisa: 200000,
    lastVisitAt: new Date(now.getTime() - 75 * 86_400_000) });
});
test.afterAll(close);

async function signIn(page, path) {
  await page.goto(`/login?next=${encodeURIComponent(path)}`);
  await page.getByRole("textbox", { name: "Email" }).fill(accounts.owner.email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === path);
}

test("Customers links duplicates to the existing detail, owners merge aliases, and POS offers the existing customer", async ({ page }) => {
  await signIn(page, "/customers");
  await page.getByRole("button", { name: "Add customer", exact: true }).first().click();
  await page.getByLabel("Customer name").fill("Duplicate attempt");
  await page.getByLabel("Mobile number (optional)").fill("09812345678");
  await page.getByRole("button", { name: "Create customer" }).click();
  await expect(page.getByText("Customer already exists for this cafe.")).toBeVisible();
  await page.getByRole("link", { name: "View Existing Customer" }).click();
  await expect(page.getByRole("heading", { name: "Existing Customer" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Customer details" })).toContainText("Average bill");
  await expect(page.getByRole("heading", { name: "Favorite Products" })).toBeVisible();

  await page.getByRole("link", { name: "All customers" }).click();
  await page.getByRole("button", { name: "Review duplicate phones" }).click();
  const review = page.getByRole("dialog", { name: "Review duplicate phones" });
  await review.getByRole("radio", { name: /Canonical customer/ }).check();
  await review.getByRole("button", { name: "Merge Customers" }).click();
  await review.getByRole("button", { name: "Confirm merge" }).click();
  await expect(review.getByText(/1 profile merged/)).toBeVisible();
  await review.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("link", { name: "Legacy alias" })).toHaveCount(0);
  await page.goto(`/customers/${duplicate}`);
  await expect(page.getByRole("link", { name: "View canonical customer" })).toHaveAttribute("href", `/customers/${keep}`);

  await page.goto("/pos");
  await page.getByRole("link", { name: /Takeaway Start an order/ }).click();
  await expect(page.getByRole("heading", { name: "New Takeaway" })).toBeVisible();
  await page.getByRole("button", { name: "Find customer", exact: true }).click();
  const lookup = page.getByRole("dialog", { name: "Find customer" });
  await lookup.getByLabel("Nepal mobile number").fill("9891123456");
  await lookup.getByRole("button", { name: "Search" }).click();
  await expect(lookup.getByRole("button", { name: /Canonical customer/ })).toHaveCount(1);
  await lookup.getByRole("button", { name: "Add New Customer" }).click();
  await page.getByLabel("Customer name").fill("POS duplicate attempt");
  await page.getByRole("button", { name: "Add and select" }).click();
  await page.getByRole("button", { name: "Use Existing Customer" }).click();
  await expect(page.getByText("Canonical customer", { exact: true })).toBeVisible();
});

test("Recipe editor, profit coverage, RFM filter and detail, and menu quadrants show recorded data", async ({ page }) => {
  await signIn(page, "/menu");
  await page.getByRole("row", { name: /Latte/ }).getByRole("button", { name: "Recipe", exact: true }).click();
  await page.getByRole("button", { name: "Add ingredient" }).click();
  await page.getByLabel("Ingredient 1").selectOption(ids.milk);
  await page.getByLabel("Quantity per serving").fill("10");
  await expect(page.getByText("NPR 25 (recipe)")).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Menu item saved.")).toBeVisible();

  const sale = await request("/api/sales", { body: {
    ...scope, checkoutId: randomUUID(), customerId: ids.customer, orderType: "takeaway", paymentMethod: "cash", notes: null, discount: null,
    items: [
      { menuItemId: ids.latte, quantity: 3, unitPriceNpr: 600 }, { menuItemId: priced, quantity: 3, unitPriceNpr: 100 },
      { menuItemId: unpriced, quantity: 2, unitPriceNpr: 100 },
    ],
  } });
  expect(sale.status, JSON.stringify(sale.data)).toBe(200);
  const canonicalStats = aggregate("analyticsCustomers", ids.main, ids.customer);
  expect((await canonicalStats.get()).get("totalOrders")).toBe(1);
  await page.goto("/analytics/profit");
  await page.getByLabel("Date range").selectOption("today");
  await expect(page.getByText("Some sold units have no cost estimate. Estimated gross profit is unavailable.")).toBeVisible();
  await expect(page.getByText("75.0%", { exact: true })).toBeVisible();

  await page.goto("/analytics/customers");
  const rfm = page.getByRole("region", { name: "RFM Overview" });
  await rfm.getByLabel("RFM segment").selectOption("New Customers");
  await expect(rfm.getByRole("row", { name: /Existing Customer/ })).toContainText("New Customers");
  await rfm.getByRole("link", { name: "Existing Customer" }).click();
  await expect(page.getByRole("region", { name: "RFM segment" })).toContainText("New Customers");
  await expect(page.getByRole("region", { name: "Favorite Products" })).toContainText("Latte · 3");

  await page.goto("/analytics/products");
  const engineering = page.getByRole("region", { name: "Menu Engineering", exact: true });
  await expect(engineering.getByRole("heading", { name: /Plowhorse/ })).toBeVisible();
  await expect(engineering.getByRole("row", { name: /Unpriced cake/ })).toContainText("Unclassified");
  const daily = await aggregate("analyticsDaily", ids.main, today).get();
  expect(daily.get("itemQuantity")).toBe(8);
  await page.goto("/business-insights");
  await expect(page.getByText("Latte is classified as a Star.")).toBeVisible();
  await expect(page.getByText("1 high-value customer is currently At Risk.")).toBeVisible();
  await expect(page.getByText("75.0% of sold units have recorded costs.")).toBeVisible();
  await expect(page.getByText("Takeaway generated 100% of net sales.")).toBeVisible();
});
