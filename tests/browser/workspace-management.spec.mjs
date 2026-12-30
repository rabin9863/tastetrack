import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { applyActionCode, confirmPasswordReset, getAuth } from "firebase/auth";
import { importFixture } from "../helpers/import-fixture.mjs";

const { accounts, adminAuth, db, setup, close, ids, password } = importFixture();
const employeeEmail = `qa-${randomUUID()}@example.invalid`;
const employeeName = "QA Barista";
const branchName = "River Branch";

test.beforeAll(() => setup(["owner", "staff"]));
test.afterAll(close);

async function login(page, email) {
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
}

async function emailCode(requestType) {
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const response = await fetch(`http://${host}/emulator/v1/projects/demo-tastetrack/oobCodes`);
  const { oobCodes } = await response.json();
  return oobCodes.filter(({ email, requestType: kind }) => email === employeeEmail && kind === requestType).at(-1)?.oobCode;
}

test("an owner configures the cafe and provisions an employee who accepts and loses access on deactivation", async ({ page, browser }) => {
  await page.goto("/login?next=%2Fsettings");
  await login(page, accounts.owner.email);
  await expect(page.getByRole("heading", { name: "Cafe settings" })).toBeVisible();
  await page.getByRole("button", { name: "Edit cafe settings" }).click();
  const settings = page.getByRole("dialog");
  await settings.getByLabel("Cafe name").fill("River Cafe");
  await settings.getByLabel("Business email").fill("river@example.invalid");
  await settings.getByLabel("Receipt PAN").fill("123456789");
  await settings.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Cafe settings saved.")).toBeVisible();
  await expect(page.getByText("river@example.invalid", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Manage branches" }).click();
  await page.getByRole("button", { name: "Add branch", exact: true }).click();
  const branch = page.getByRole("dialog");
  await branch.getByLabel("Branch name").fill(branchName);
  await branch.getByLabel("Street address").fill("8 River Road");
  await branch.getByRole("button", { name: "Add branch", exact: true }).click();
  await expect(page.getByText("8 River Road")).toBeVisible();
  const branchRow = page.getByRole("listitem").filter({ hasText: branchName });
  await branchRow.getByRole("button", { name: "Edit" }).click();
  await branch.getByLabel("Street address").fill("9 River Road");
  await branch.getByRole("button", { name: "Edit branch" }).click();
  await expect(page.getByText("9 River Road")).toBeVisible();

  await page.goto("/staff");
  await page.getByRole("button", { name: "Add staff record" }).first().click();
  const employment = page.getByRole("dialog");
  await employment.getByLabel("Staff name").fill(employeeName);
  await employment.getByLabel("Email", { exact: true }).fill(employeeEmail);
  await employment.getByLabel("Primary branch").selectOption({ label: branchName });
  await employment.getByRole("button", { name: "Create staff record" }).click();
  const staffRow = page.getByRole("row").filter({ hasText: employeeName });
  await expect(staffRow.getByText("No login access")).toBeVisible();
  await staffRow.getByRole("button", { name: "Activate login access", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Activate login access", exact: true }).click();
  await expect(page.getByText("Firebase Auth emulator recorded the email request.")).toBeVisible();
  await expect(staffRow.getByText(/Setup pending/)).toBeVisible();
  const resetCode = await emailCode("PASSWORD_RESET");
  expect(resetCode).toBeTruthy();
  await confirmPasswordReset(getAuth(accounts.staff.client), resetCode, password);

  const context = await browser.newContext();
  try {
    const employee = await context.newPage();
    await employee.goto("/staff-access");
    await employee.getByRole("link", { name: "Sign in to accept" }).click();
    await login(employee, employeeEmail);
    await expect(employee).toHaveURL(/\/staff-access$/);
    if (!(await adminAuth.getUserByEmail(employeeEmail)).emailVerified) {
      await employee.getByRole("button", { name: "Resend verification email" }).click();
      await expect.poll(() => emailCode("VERIFY_EMAIL")).toBeTruthy();
      await applyActionCode(getAuth(accounts.staff.client), await emailCode("VERIFY_EMAIL"));
      await employee.getByRole("button", { name: "Check verification" }).click();
    }
    await employee.getByRole("button", { name: "Accept invitation" }).click();
    await expect(employee).toHaveURL(/\/pos$/);
    await expect(employee.getByText(branchName, { exact: true }).first()).toBeVisible();

    await page.reload();
    await expect(staffRow.getByText("Cafe Staff", { exact: true })).toBeVisible();
    await staffRow.getByRole("button", { name: "Manage permissions" }).click();
    await page.getByRole("dialog").getByLabel("Cafe role").selectOption("cafe_admin");
    await page.getByRole("dialog").getByRole("button", { name: "Manage permissions" }).click();
    await expect(staffRow.getByText("Cafe Admin", { exact: true })).toBeVisible();
    await staffRow.getByRole("button", { name: "Deactivate employment" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Deactivate", exact: true }).click();
    await expect(staffRow.getByText("Access revoked")).toBeVisible();
    await expect(employee.getByRole("heading", { name: "Your access is suspended" })).toBeVisible();
    const identity = await adminAuth.getUserByEmail(employeeEmail);
    expect(identity.disabled).toBe(false);
    expect((await db.doc(`cafeMemberships/${ids.cafe}__${identity.uid}`).get()).get("status")).toBe("suspended");
  } finally {
    await context.close();
  }
});
