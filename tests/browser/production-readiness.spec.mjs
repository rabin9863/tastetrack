import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { applyActionCode, confirmPasswordReset, getAuth } from "firebase/auth";
import { importFixture } from "../helpers/import-fixture.mjs";

const { accounts, adminAuth, db, setup, close, ids, password, scope, request } =
  importFixture();
const tableId = `${ids.cafe}-smoke-table`;
const categoryId = `${ids.cafe}-smoke-menu`;
const cakeId = `${ids.cafe}-smoke-cake`;
const widths = [320, 360, 390, 768, 1024, 1440];

test.beforeAll(async () => {
  await setup(["owner", "admin", "staff", "outsider", "reset", "customer"]);
  await db.doc(`subscriptions/${ids.cafe}`).update({ planId: "pro" });
  const now = new Date();
  await Promise.all([
    db
      .doc(`menuItems/${ids.latte}`)
      .update({ createdAt: now, categoryId, trackInventory: false }),
    db.doc(`categories/${categoryId}`).set({
      cafeId: ids.cafe,
      name: "Cafe menu",
      status: "active",
      sortOrder: 0,
      createdAt: now,
    }),
    db.doc(`menuItems/${cakeId}`).set({
      cafeId: ids.cafe,
      name: "Cake",
      status: "active",
      categoryId,
      sellingPriceNpr: 250,
      createdAt: now,
    }),
    db.doc(`tables/${tableId}`).set({
      ...scope,
      name: "Window Table",
      status: "available",
      sortOrder: 1,
      createdAt: now,
    }),
  ]);
});
test.afterAll(close);

async function login(page, email, next, secret = password) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(secret);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
}

async function checkWidths(page, path) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 950 });
    await expect
      .poll(
        () =>
          page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          ),
        { message: `${path} should fit at ${width}px` },
      )
      .toBeLessThanOrEqual(1);
  }
}

test("registration shows field errors, preserves input, and offers sign-in for duplicate email", async ({
  page,
}) => {
  await page.goto("/register");
  const name = page.getByLabel("Full name", { exact: true });
  const email = page.getByLabel("Email", { exact: true });
  const pass = page.getByLabel("Password", { exact: true });
  const confirmation = page.getByLabel("Confirm password", { exact: true });
  await name.fill("   ");
  await email.fill("bad@email");
  await pass.fill("weak");
  await confirmation.fill("different");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(name).toBeFocused();
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(pass).toHaveAttribute("aria-invalid", "true");
  await expect(confirmation).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Passwords must match.")).toBeVisible();
  await expect(email).toHaveValue("bad@email");
  await page
    .getByRole("button", { name: "Show password", exact: true })
    .click();
  await expect(pass).toHaveAttribute("type", "text");
  await page
    .getByRole("button", { name: "Hide password", exact: true })
    .click();
  await name.fill("Audit Owner");
  await email.fill(accounts.owner.email.toUpperCase());
  await pass.fill(password);
  await confirmation.fill(password);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const duplicate = page.getByRole("alert").filter({
    hasText: "An account already exists with this email. Sign in instead.",
  });
  await expect(
    duplicate.getByRole("link", { name: "Sign in", exact: true }),
  ).toHaveAttribute("href", "/login");
  await expect(pass).toHaveValue("");
  await expect(confirmation).toHaveValue("");
  await checkWidths(page, "/register");
});

test("owner registration and onboarding normalize values and create one workspace", async ({
  page,
}) => {
  const email = `owner-${randomUUID()}@example.invalid`;
  await page.goto("/register");
  await page.getByLabel("Full name").fill("  New Cafe Owner  ");
  await page.getByLabel("Email", { exact: true }).fill(email.toUpperCase());
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  const codeEndpoint = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/emulator/v1/projects/demo-tastetrack/oobCodes`;
  async function verificationCodes() {
    const { oobCodes } = await (await fetch(codeEndpoint)).json();
    return oobCodes.filter((entry) => entry.email === email && entry.requestType === "VERIFY_EMAIL");
  }
  await expect.poll(async () => (await verificationCodes()).length).toBe(1);
  await page.getByRole("button", { name: "Resend verification email" }).click();
  await expect(page.getByText("Firebase accepted the verification email request. Check your inbox.")).toBeVisible();
  const codes = await verificationCodes();
  expect(codes).toHaveLength(2);
  await applyActionCode(getAuth(accounts.owner.client), codes.at(-1).oobCode);
  await page.getByRole("button", { name: "Check verification" }).click();
  await expect(page.getByText("Email verified.", { exact: true })).toBeVisible();
  expect((await adminAuth.getUserByEmail(email)).emailVerified).toBe(true);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Cafe name (required)").fill("  Readiness Cafe  ");
  await page.getByLabel("Cafe phone").fill("123");
  await page.getByLabel("Cafe email").fill("bad-email");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByLabel("Cafe phone")).toBeFocused();
  await expect(page.getByLabel("Cafe email")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await page.getByLabel("Cafe phone").fill("09812345678");
  await page.getByLabel("Cafe email").fill("CAFE@example.invalid");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Primary branch name").fill("  ");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByLabel("Primary branch name")).toBeFocused();
  await page.getByLabel("Primary branch name").fill("  First Branch  ");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Create cafe" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  const profile = (
    await db.collection("users").where("email", "==", email).get()
  ).docs[0];
  const cafes = await db
    .collection("cafes")
    .where("ownerUserId", "==", profile.id)
    .get();
  expect(cafes.size).toBe(1);
  expect(cafes.docs[0].data()).toMatchObject({
    name: "Readiness Cafe",
    phone: "+9779812345678",
    email: "cafe@example.invalid",
  });
  expect((await db.doc(`branches/${profile.id}`).get()).get("name")).toBe(
    "First Branch",
  );
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByLabel("Profile menu").click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/login");
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=/);
});

test("login and reset validate email, and reset keeps account existence private", async ({
  page,
}) => {
  await login(page, accounts.reset.email, undefined, "WrongPassword27");
  await expect(
    page.getByText("Email or password is incorrect.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
  await checkWidths(page, "/login");
  // The login page stays mounted (with its own "Email" field) until the
  // client-side navigation commits, so wait for the reset form before typing.
  const openResetForm = async () => {
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
    await expect(
      page.getByRole("heading", { name: "Reset your password" }),
    ).toBeVisible();
  };
  await openResetForm();
  const resetEmail = page.getByLabel("Email", { exact: true });
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(
    page.getByText("Enter your email address.", { exact: true }),
  ).toBeVisible();
  await resetEmail.fill("invalid");
  await page.getByRole("button", { name: "Send reset link" }).click();
  const invalidMessage = page.getByText("Enter a valid email address.", {
    exact: true,
  });
  await expect(invalidMessage).toBeVisible();
  await expect(resetEmail).toHaveValue("invalid");
  await expect(resetEmail).toHaveAttribute("aria-invalid", "true");
  await expect(resetEmail).toHaveAttribute(
    "aria-describedby",
    (await invalidMessage.getAttribute("id")) ?? "",
  );
  const success =
    "If an account exists for this email, a password reset link has been sent.";
  await resetEmail.fill("unknown-reset@example.invalid");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toHaveText(success);
  await page.getByRole("link", { name: "Back to Login" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await openResetForm();
  await page
    .getByLabel("Email", { exact: true })
    .fill(accounts.reset.email.toUpperCase());
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toHaveText(success);
  const endpoint = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/emulator/v1/projects/demo-tastetrack/oobCodes`;
  const { oobCodes } = await (await fetch(endpoint)).json();
  const reset = oobCodes.find(
    ({ email, requestType }) =>
      email === accounts.reset.email && requestType === "PASSWORD_RESET",
  );
  expect(Boolean(reset)).toBe(true);
  const newPassword = "SafeReset27Password";
  await confirmPasswordReset(
    getAuth(accounts.reset.client),
    reset.oobCode,
    newPassword,
  );
  await login(page, accounts.reset.email, undefined, newPassword);
  await expect(
    page.getByRole("heading", { name: "Your access is pending" }),
  ).toBeVisible();
});

test("signed-out, staff, suspended cafe, platform and customer journeys use the intended guards", async ({
  browser,
  page,
}) => {
  await page.goto("/tables");
  await expect(page).toHaveURL(/\/login\?next=/);
  await login(page, accounts.staff.email, "/tables");
  await expect(
    page.getByRole("heading", { name: "Tables", exact: true }),
  ).toBeVisible();
  await page.goto("/staff");
  await expect(page).toHaveURL(/\/unauthorized$/);
  await page.goto("/demo/cafe-staff");
  await expect(
    page.getByText("Demo Mode", { exact: true }).first(),
  ).toBeVisible();
  await page.getByLabel("Profile menu").click();
  await expect(
    page.getByText(accounts.staff.email, { exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);

  await db.doc(`cafes/${ids.outside}`).update({ status: "suspended" });
  await db
    .doc(`platformUsers/${accounts.admin.uid}`)
    .set({ uid: accounts.admin.uid, role: "super_admin", status: "active" });
  await db.doc(`cafeCustomerRelationships/${accounts.customer.uid}`).set({
    userId: accounts.customer.uid,
    cafeId: ids.cafe,
    customerId: ids.customer,
    status: "active",
  });
  for (const [email, path, heading] of [
    [accounts.outsider.email, "/pos", "Cafe access is paused"],
    [accounts.admin.email, "/super-admin", "Platform overview"],
    [accounts.customer.email, "/customer/profile", "Your profile"],
  ]) {
    const context = await browser.newContext();
    try {
      const tab = await context.newPage();
      await login(tab, email, path);
      await expect(tab).toHaveURL((url) => url.pathname === path);
      await expect(
        tab.getByRole("heading", { name: heading, exact: false }).first(),
      ).toBeVisible();
    } finally {
      await context.close();
    }
  }
});

test("saved item removal, cancellation and double-click checkout remain consistent", async ({
  page,
}) => {
  await login(page, accounts.owner.email, `/tables/${tableId}`);
  await page.getByRole("button", { name: "Add Latte to cart" }).click();
  await page.getByRole("button", { name: "Add Cake to cart" }).click();
  await page.getByRole("button", { name: "Save Order" }).click();
  await expect(page.getByText("Order saved.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Decrease Latte quantity" }).click();
  const remove = page.getByRole("dialog", {
    name: "Remove Latte from this order?",
  });
  await expect(remove).toContainText("Reducing the quantity to zero");
  await expect(
    remove.getByRole("button", { name: "Cancel", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(remove).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Remove Latte", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Remove Latte", exact: true }).click();
  await remove
    .getByRole("button", { name: "Remove item", exact: true })
    .click();
  await page.getByRole("button", { name: "Save Order" }).click();
  await expect(
    page.getByRole("button", { name: "Checkout", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Cancel Order", exact: true }).click();
  const cancel = page.getByRole("dialog", { name: "Cancel this order?" });
  await expect(cancel).toContainText("The table will become available.");
  await cancel.getByRole("button", { name: "Keep Order", exact: true }).click();
  await expect(cancel).toHaveCount(0);
  await page.getByRole("button", { name: "Checkout", exact: true }).click();
  const checkout = page.getByRole("dialog", { name: "Checkout", exact: true });
  await checkout.getByRole("radio", { name: "Cash", exact: true }).check();
  let checkoutRequests = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/sales") checkoutRequests++;
  });
  await checkout
    .getByRole("button", { name: "Record payment" })
    .evaluate((button) => {
      button.click();
      button.click();
    });
  await expect(
    page.getByRole("dialog", { name: "Payment recorded" }),
  ).toBeVisible();
  expect(checkoutRequests).toBe(1);
  expect((await db.doc(`tables/${tableId}`).get()).get("status")).toBe(
    "available",
  );
  expect(
    (await db.collection("bills").where("cafeId", "==", ids.cafe).get()).size,
  ).toBe(1);

  await page.getByRole("button", { name: "Back to Tables" }).click();
  await page.goto(`/tables/${tableId}`);
  await page.getByRole("button", { name: "Add Cake to cart" }).click();
  await page.getByRole("button", { name: "Save Order" }).click();
  await expect(page.getByText("Order saved.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cancel Order", exact: true }).click();
  await cancel
    .getByRole("button", { name: "Cancel Order", exact: true })
    .click();
  await expect(page).toHaveURL(/\/tables$/);
  expect((await db.doc(`tables/${tableId}`).get()).get("status")).toBe(
    "available",
  );
});

test("core workflows fit all requested and narrow viewport widths", async ({ page }) => {
  test.setTimeout(90_000);
  const routes = [
    ["/dashboard", "Business overview"],
    ["/tables", "Tables"],
    [`/tables/${tableId}`, "Window Table"],
    ["/pos", "Point of sale"],
    ["/takeaway/new", "New Takeaway"],
    ["/customers", "Customers"],
    ["/menu", "Menu"],
    ["/inventory", "Inventory"],
    ["/expenses", "Expenses"],
    ["/analytics/sales", "Sales analytics"],
    ["/data-import", "Data import"],
  ];
  await login(page, accounts.owner.email, "/dashboard");
  await expect(page).toHaveURL(/\/dashboard$/);
  for (const [path, title] of routes) {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { name: title, exact: false }).first(),
    ).toBeVisible();
    await checkWidths(page, path);
  }
});

test("mobile and tablet navigation traps focus, closes on Escape, and restores the opener", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 860 });
  await login(page, accounts.owner.email, "/dashboard");
  await expect(page).toHaveURL(/\/dashboard$/);
  const opener = page.getByRole("button", { name: "Open navigation", includeHidden: true });
  const drawer = page.getByRole("dialog", { name: "Workspace navigation" });
  const closeButton = drawer.getByRole("button", { name: "Close navigation" });
  for (const width of [360, 768]) {
    await page.setViewportSize({ width, height: 860 });
    await opener.focus();
    await page.keyboard.press("Enter");
    await expect(drawer).toBeVisible();
    await expect(opener).toHaveAttribute("aria-expanded", "true");
    await expect(opener).toHaveAttribute("aria-controls", await drawer.getAttribute("id"));
    await expect(closeButton).toBeFocused();
    const links = drawer.getByRole("link");
    await page.keyboard.press("Shift+Tab");
    await expect(links.last()).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(closeButton).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(links.first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(opener).toHaveAttribute("aria-expanded", "false");
  }
  await opener.click();
  await expect(drawer).toBeVisible();
  await closeButton.click();
  await expect(opener).toBeFocused();
  await opener.click();
  await drawer.getByRole("link", { name: "Menu", exact: true }).click();
  await expect(page).toHaveURL(/\/menu$/);
  await expect(drawer).toBeHidden();
});

test("public and subscription plans show implemented features and omit misleading links", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Historical Import Workflow" })).toBeVisible();
  await expect(page.getByText(/Cafe owners and admins on Growth, Pro and Enterprise can import/)).toBeVisible();
  await page.goto("/pricing");
  const enterprise = page.getByRole("main").getByText("Enterprise", { exact: true }).locator("../..");
  await expect(enterprise.getByRole("link")).toHaveCount(0);
  await expect(page.getByRole("main").getByText("Historical CSV import", { exact: true })).toBeVisible();
  await expect(page.getByText(/standard reports|advanced reports|data export|ambience analytics|forecasting/i)).toHaveCount(0);
  await login(page, accounts.owner.email, "/subscription");
  await expect(page.getByRole("heading", { name: "Plan features" })).toBeVisible();
  await expect(page.getByRole("main").getByText("Historical CSV import", { exact: true })).toBeVisible();
  await expect(page.getByRole("main").getByText(/standard reports|advanced reports|review analytics|forecasting/i)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Cafe Settings" })).toHaveCount(0);
});

test("disabled profile blocks the API and Starter hides locked navigation", async ({
  browser,
  page,
}) => {
  await db
    .doc(`platformUsers/${accounts.staff.uid}`)
    .set({ uid: accounts.staff.uid, role: "super_admin", status: "disabled" });
  const denied = await request("/api/customers", {
    who: "staff",
    body: { cafeId: ids.cafe, action: "lookup", phoneNumber: "9812345678" },
  });
  expect(denied.status).toBe(403);
  await login(page, accounts.staff.email, "/tables");
  await expect(
    page.getByRole("heading", { name: "Your account is disabled" }),
  ).toBeVisible();
  await db.doc(`subscriptions/${ids.cafe}`).update({ planId: "starter" });
  const context = await browser.newContext();
  try {
    const owner = await context.newPage();
    await login(owner, accounts.owner.email, "/inventory");
    await expect(
      owner.getByRole("heading", { name: "Inventory analytics is locked" }),
    ).toBeVisible();
    await expect(
      owner
        .getByRole("navigation", { name: "Workspace navigation" })
        .getByRole("link", { name: "Inventory", exact: true }),
    ).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("platform administration works without cafe membership and manages real cafe, plan and user status", async ({ page }) => {
  test.setTimeout(90_000);
  const admin = accounts.admin;
  const cafeName = `Readiness ${ids.cafe}`;
  const statusEndpoint = "/api/platform/users";
  await db.doc(`platformUsers/${admin.uid}`).set({ uid: admin.uid, role: "super_admin", status: "active" });
  await db.doc(`cafes/${ids.cafe}`).update({ name: cafeName, createdAt: new Date() });
  await db.doc(`subscriptions/${ids.cafe}`).update({ createdAt: new Date() });

  const denied = await request(statusEndpoint, { body: { action: "list" } });
  expect(denied.status).toBe(403);
  await login(page, admin.email, "/dashboard");
  await expect(page).toHaveURL(/\/super-admin$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/super-admin$/);
  await db.doc(`cafeMemberships/${ids.cafe}__${admin.uid}`).delete();
  await page.reload();
  await expect(page.getByText("Registered cafes", { exact: true })).toBeVisible();
  await checkWidths(page, "/super-admin");
  await page.goto("/super-admin/cafes");
  await page.getByLabel("Cafe name starts with").fill(cafeName);
  await page.getByLabel("Cafe status", { exact: true }).selectOption("active");
  await page.getByRole("button", { name: "Search" }).click();
  const cafe = page.getByRole("row").filter({ hasText: cafeName });
  await expect(cafe).toHaveCount(1);
  await checkWidths(page, "/super-admin/cafes");
  await cafe.getByRole("button", { name: "Suspend", exact: true }).click();
  const modal = page.getByRole("dialog");
  await expect(modal).toBeVisible();
  await modal.getByRole("button", { name: "Suspend cafe", exact: true }).click();
  await expect(cafe).toHaveCount(0);
  await page.getByLabel("Cafe status", { exact: true }).selectOption("suspended");
  await expect(cafe).toBeVisible();
  await cafe.getByRole("button", { name: "Activate", exact: true }).click();
  await modal.getByRole("button", { name: "Activate cafe", exact: true }).click();
  await expect(cafe).toHaveCount(0);

  await page.goto("/super-admin/subscriptions");
  await page.getByLabel("Subscription status", { exact: true }).selectOption("active");
  await page.getByLabel("Cafe ID", { exact: true }).fill(ids.cafe);
  await page.getByRole("button", { name: "Search" }).click();
  const subscription = page.getByRole("row").filter({ hasText: cafeName });
  await subscription.getByRole("button", { name: "Change plan" }).click();
  await modal.getByLabel("Plan", { exact: true }).selectOption("growth");
  await modal.getByRole("button", { name: "Save plan" }).click();
  await expect(subscription).toContainText("Growth");
  await page.goto("/super-admin/plans");
  await expect(page.getByRole("heading", { name: "Growth", exact: true })).toBeVisible();

  await page.goto("/super-admin/users");
  await page.getByLabel("Account email").fill(accounts.owner.email);
  await page.getByLabel("Account status").selectOption("active");
  await page.getByRole("button", { name: "Search" }).click();
  const ownerRow = page.getByRole("listitem").filter({ hasText: accounts.owner.email });
  await ownerRow.getByRole("button", { name: "Disable", exact: true }).click();
  await modal.getByRole("button", { name: "Disable access" }).click();
  await expect(ownerRow).toHaveCount(0);
  const blocked = await request("/api/analytics/performance", { body: { cafeId: ids.cafe, preset: "today" } });
  expect(blocked.status).toBe(403);
  await page.getByLabel("Account status").selectOption("disabled");
  await expect(ownerRow).toContainText("Disabled");
  await checkWidths(page, "/super-admin/users");
  await ownerRow.getByRole("button", { name: "Enable", exact: true }).click();
  await modal.getByRole("button", { name: "Enable access" }).click();
  await expect(ownerRow).toHaveCount(0);
  expect((await db.doc(`users/${accounts.owner.uid}`).get()).get("status")).toBe("active");
  expect((await request(statusEndpoint, { who: "admin", body: { action: "status", uid: admin.uid, status: "disabled" } })).status).toBe(403);
});

test("a revoked session is denied and a fresh login restores access", async ({ page }) => {
  const { authTime } = await accounts.owner.user.getIdTokenResult();
  await expect.poll(() => Date.now()).toBeGreaterThanOrEqual(Date.parse(authTime) + 1000);
  await adminAuth.revokeRefreshTokens(accounts.owner.uid);
  const body = { cafeId: ids.cafe, preset: "today" };
  const result = await request("/api/analytics/performance", { body });
  expect(result.status).toBe(401);
  await login(page, accounts.owner.email, "/dashboard");
  await expect(page.getByRole("region", { name: "Business Performance Dashboard" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Financial trend" })).toBeVisible();
});
