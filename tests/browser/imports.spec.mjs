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
