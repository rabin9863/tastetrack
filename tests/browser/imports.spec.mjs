import { expect, test } from "@playwright/test";
import { importFixture } from "../helpers/import-fixture.mjs";

const { accounts, setup, close, ids, password, slashDate, date } = importFixture();
test.beforeAll(() => setup(["owner"]));
test.afterAll(close);

test("review a CSV, confirm it, reopen the job, and read the imported sale on the existing dashboard", async ({ page }) => {
  await page.goto("/login?next=%2Fdata-import");
  await page.getByRole("textbox", { name: "Email" }).fill(accounts.owner.email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/data-import");
  await expect(page.getByRole("heading", { name: "Data import" })).toBeVisible();
  await page.getByLabel("Default branch").selectOption(ids.main);
  await page.getByLabel("CSV file").setInputFiles({
    name: "preview-sales.csv", mimeType: "text/csv",
    buffer: Buffer.from(`Date,Item,Qty,Rate,Order type,Payment,Phone\n${slashDate},Latte,2,125.25,pickup,cash,9812345678`),
  });
  await page.getByRole("button", { name: "Upload CSV" }).click();
  await page.getByRole("button", { name: "Validate and preview" }).click();
  await expect(page.getByRole("region", { name: "Normalized rows" })).toContainText("+9779812345678");
  await expect(page.getByRole("region", { name: "Normalized rows" })).toContainText("NPR 250.5");
  const confirm = page.getByRole("button", { name: "Confirm and import" });
  await expect(confirm).toBeDisabled();
  await page.getByRole("checkbox", { name: "I reviewed the mapping and preview." }).check();
  await confirm.click();
  await expect(page.getByText("Analytics have been updated for imported records.")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "preview-sales.csv" }).click();
  await expect(page.getByRole("heading", { name: "Reviewed import summary" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.screenshot({ path: test.info().outputPath("import-mobile.png"), fullPage: true });
  await page.goto("/analytics/sales");
  await page.getByLabel("Date range").selectOption("custom");
  await page.getByLabel("Start date").fill(date);
  await page.getByLabel("End date").fill(date);
  await page.getByRole("button", { name: "Apply range" }).click();
  await expect(page.getByRole("region", { name: "Payment methods" })).toContainText("NPR 250.5");
});

test("four-column imports report unknown classifications on Overview, sales reports, insights and bills", async ({ page }) => {
  await page.goto("/login?next=%2Fdata-import");
  await page.getByRole("textbox", { name: "Email" }).fill(accounts.owner.email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL(/\/data-import$/);
  await page.getByLabel("CSV file").setInputFiles({
    name: "historical-export.csv", mimeType: "text/csv",
    buffer: Buffer.from(`Time,Customer,Items,Total\n${date} 10:15,Unknown (unknown),Americano S x2 (Rs. 165) | Surya light x2 (Rs. 30),350`),
  });
  await page.getByRole("button", { name: "Upload CSV" }).click();
  await page.getByLabel("Import branch").selectOption(ids.annex);
  await expect(page.getByLabel("Default order type")).toHaveValue("unknown");
  await expect(page.getByLabel("Default payment method")).toHaveValue("unknown");
  await page.getByRole("button", { name: "Validate and preview" }).click();
  const parsed = page.getByRole("list", { name: "Parsed orders" });
  for (const value of ["Walk-in", "Americano S × 2 at NPR 165", "NPR 390", "NPR 350", "NPR 40 discount"]) {
    await expect(parsed).toContainText(value);
  }
  await page.setViewportSize({ width: 360, height: 840 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await page.getByRole("checkbox", { name: "I reviewed the mapping and preview." }).check();
  await page.getByRole("button", { name: "Confirm and import" }).click();
  await expect(page.getByText("Analytics have been updated for imported records.")).toBeVisible();
  await page.goto("/dashboard");
  await page.getByLabel("Performance branch").selectOption(ids.annex);
  await page.getByLabel("Performance period").selectOption("yesterday");
  const dashboard = page.getByRole("region", { name: "Business Performance Dashboard" });
  await expect(dashboard.getByText("Net sales", { exact: true }).first().locator("..")).toContainText("NPR 350");
  await expect(dashboard.getByText("Average order value", { exact: true }).first().locator("..")).toContainText("NPR 350");
  await expect(dashboard.getByText("Unknown / Not recorded · 1", { exact: true })).toHaveCount(2);
  await expect(dashboard.getByRole("region", { name: "Financial trend" })).toContainText("Hourly totals");
  await expect(dashboard.getByText("Best sales hour").locator("..")).toContainText("10:00");
  await expect(dashboard.getByText("Best-selling product").locator("..")).toContainText("Americano S");

  await page.goto("/analytics/sales");
  await page.getByLabel("Analytics branch").selectOption(ids.annex);
  await page.getByLabel("Date range").selectOption("yesterday");
  for (const name of ["Payment methods", "Order types"]) {
    const breakdown = page.getByRole("region", { name, exact: true });
    const category = breakdown.getByText("Unknown / Not recorded", { exact: true }).locator("../..");
    await expect(category).toContainText("NPR 350");
    await expect(category).toContainText("1 order");
  }

  await page.goto("/business-insights");
  await page.getByLabel("Analytics branch").selectOption(ids.annex);
  await page.getByLabel("Date range").selectOption("yesterday");
  await expect(page.getByRole("heading", { name: "Unknown / Not recorded", exact: true })).toHaveCount(2);
  await expect(page.getByText("NPR 350 in net sales across 1 paid order", { exact: false })).toBeVisible();

  await page.goto("/bills");
  await page.getByLabel("Branch", { exact: true }).selectOption(ids.annex);
  await page.getByLabel("Payment method", { exact: true }).selectOption("unknown");
  const billLink = page.getByRole("link", { name: /^IMP-BILL-/ });
  await expect(billLink).toBeVisible();
  await expect(billLink.locator("xpath=ancestor::tr")).toContainText("Unknown / Not recorded");
  await billLink.click();
  const receipt = page.getByRole("article", { name: "Receipt" });
  await expect(receipt.getByText("Unknown / Not recorded", { exact: true })).toHaveCount(2);
  await expect(receipt.getByText("Historical import", { exact: true })).toBeVisible();
});

test("the preview applies selected overrides across pages and saves individual corrections", async ({ page }) => {
  await page.goto("/login?next=%2Fdata-import");
  await page.getByRole("textbox", { name: "Email" }).fill(accounts.owner.email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL(/\/data-import$/);
  await page.getByLabel("Default branch").selectOption(ids.main);
  const rows = Array.from({ length: 14 }, (_, index) =>
    `${date} 09:30,Override Guest ${index + 1},Latte x1 (NPR 100),100,${index === 0 ? "eSewa,Dine-in" : ","}`);
  await page.getByLabel("CSV file").setInputFiles({
    name: "classified-export.csv", mimeType: "text/csv",
    buffer: Buffer.from(["Time,Customer,Items,Total,Payment Method,Order Type", ...rows].join("\n")),
  });
  await page.getByRole("button", { name: "Upload CSV" }).click();
  await page.getByRole("button", { name: "Validate and preview" }).click();
  const card = (name) => page.getByRole("list", { name: "Parsed orders" }).locator(":scope > li")
    .filter({ has: page.getByText(name, { exact: true }) });
  const first = card("Override Guest 1");
  await expect(first.getByRole("definition").filter({ hasText: "Digital Wallet" })).toBeVisible();
  await first.getByLabel("Override order type").selectOption("takeaway");
  await page.getByLabel("Select CSV row 3", { exact: true }).check();
  await page.getByRole("button", { name: "Next orders" }).click();
  await page.getByLabel("Select CSV row 14", { exact: true }).check();
  await expect(page.getByText("2 selected", { exact: true })).toBeVisible();
  await page.getByLabel("Bulk payment method").selectOption("card");
  await page.getByRole("button", { name: "Apply to selected" }).click();
  await expect(card("Override Guest 13").getByLabel("Override payment method")).toHaveValue("card");
  await expect(page.getByRole("button", { name: "Confirm and import" })).toHaveCount(0);
  await page.getByRole("button", { name: "Apply overrides and revalidate" }).click();
  await expect(first.getByLabel("Override order type")).toHaveValue("takeaway");
  await expect(card("Override Guest 2").getByLabel("Override payment method")).toHaveValue("card");
  await expect(card("Override Guest 3").getByRole("definition").filter({ hasText: "Unknown / Not recorded" })).toHaveCount(2);
  await page.getByRole("button", { name: "Next orders" }).click();
  await expect(card("Override Guest 13").getByLabel("Override payment method")).toHaveValue("card");
  await page.getByRole("checkbox", { name: "I reviewed the mapping and preview." }).check();
  await page.getByRole("button", { name: "Confirm and import" }).click();
  await expect(page.getByText("14 records imported.", { exact: false })).toBeVisible();
});
