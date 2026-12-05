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
  await expect(page.getByRole("region", { name: "Normalized rows" })).toContainText("NPR 250.50");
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

test("four-column preview prompts for defaults and shows adjusted sales on Overview", async ({ page }) => {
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
  await page.getByLabel("Default order type").selectOption("takeaway");
  await page.getByLabel("Default payment method").selectOption("cash");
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
  await expect(dashboard.getByRole("region", { name: "Financial trend" })).toContainText("Hourly totals");
  await expect(dashboard.getByText("Best sales hour").locator("..")).toContainText("10:00");
  await expect(dashboard.getByText("Best-selling product").locator("..")).toContainText("Americano S");
});
