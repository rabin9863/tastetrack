import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { applyActionCode, confirmPasswordReset, getAuth, sendEmailVerification, signInWithEmailAndPassword } from "firebase/auth";
import { doc, getDocFromServer, setDoc, updateDoc } from "firebase/firestore";
import { importFixture } from "./helpers/import-fixture.mjs";

const { accounts, adminAuth, db, setup, close, ids, password, request } = importFixture();
const cafeId = ids.cafe;
const localAuth = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`;
const staffRecord = (action, id, fields, who = "owner") => request("/api/staff", { who, body: { cafeId, action, id, fields } });
const access = (action, id, role, who = "owner") => request("/api/staff", { who, body: { cafeId, operation: "access", action, id, role } });
const branch = (action, id, fields, who = "owner") => request("/api/branches", { who, body: { cafeId, action, id, fields } });
const staffInvite = (action, who, id) => request("/api/staff-access", { who, body: { action, id } });
const employee = (email, branchId = ids.main) => ({
  displayName: "Synthetic employee", email, employmentStatus: "active", defaultBranchId: branchId, branchIds: [],
});
const staffRef = (id) => db.doc(`staffProfiles/${id}`);
const inviteRef = (id) => db.doc(`staffAccessInvitations/${id}`);
const membership = (id, uid) => db.doc(`cafeMemberships/${id}__${uid}`);
const staffEmailBudget = (id = cafeId) => db.doc(`cafes/${id}/management/staffEmail`);

function assertStatus(result, status = 200) {
  assert.equal(result.status, status, JSON.stringify(result.data));
  return result.data;
}

async function codes(email, requestType) {
  const response = await fetch(`${localAuth}/emulator/v1/projects/demo-tastetrack/oobCodes`);
  assert.equal(response.status, 200);
  return (await response.json()).oobCodes.filter((code) => code.email === email && code.requestType === requestType);
}

async function ageSetupAttempts(id) {
  const ref = staffEmailBudget();
  const attempts = (await ref.get()).get("attempts");
  await ref.update({ attempts: attempts.map((attempt) => attempt.staffId === id && attempt.kind === "setup"
    ? { ...attempt, attemptedAt: Date.now() - 120_000 } : attempt) });
  await inviteRef(id).update({ lastEmailAttemptAt: new Date(0) });
}

before(() => setup());
after(async () => {
  delete accounts.newStaff;
  await close();
});

test("owners can set cafe and branch information and cannot modify protected fields", async () => {
  const fields = { name: "Phase A Cafe", panNumber: "123456789", phone: "9812345678", email: "CAFE@example.invalid",
    address: "East Street", municipality: "Kathmandu", ownerUserId: accounts.admin.uid, status: "active" };
  for (const who of ["outsider", "admin", "staff"]) {
    assertStatus(await request("/api/cafe-settings", { who, body: { cafeId, fields } }), 403);
  }
  assertStatus(await request("/api/cafe-settings", { body: { cafeId, fields } }));
  const cafe = (await db.doc(`cafes/${cafeId}`).get()).data();
  assert.equal(cafe.ownerUserId, accounts.owner.uid);
  assert.equal(cafe.email, "cafe@example.invalid");
  assert.equal(cafe.panNumber, fields.panNumber);
  assert.equal(cafe.phone, "+9779812345678");
  assertStatus(await branch("edit", ids.main, { name: "Primary updated", address: "Central Street", isPrimary: false }));
  assert.equal((await db.doc(`branches/${ids.main}`).get()).get("isPrimary"), true);
  assertStatus(await branch("deactivate", ids.main), 409);
  assertStatus(await branch("edit", ids.outside, { name: "Blocked" }), 404);
  assertStatus(await branch("create", randomUUID(), { name: "Blocked" }, "admin"), 403);
  await assert.rejects(updateDoc(doc(accounts.owner.firestore, "cafes", cafeId), { name: "Browser bypass" }), { code: "permission-denied" });
});

test("receipts snapshot effective branch and cafe details across later settings changes", async () => {
  await db.doc(`menuItems/${ids.latte}`).update({ trackInventory: false });
  const checkout = assertStatus(await request("/api/sales", { body: {
    cafeId, branchId: ids.main, checkoutId: randomUUID(), orderType: "takeaway", customerId: null,
    discount: null, paymentMethod: "cash", notes: null, items: [{ menuItemId: ids.latte, quantity: 1, unitPriceNpr: 600 }],
  } }));
  const ref = db.doc(`bills/${checkout.billId}`);
  const expected = { address: "Central Street", phone: "+9779812345678", email: "cafe@example.invalid", panNumber: "123456789" };
  assert.deepEqual((await ref.get()).get("receipt"), expected);
  assertStatus(await request("/api/cafe-settings", { body: { cafeId, fields: { name: "Renamed cafe", address: "North Street" } } }));
  assert.equal((await ref.get()).get("cafeName"), "Phase A Cafe");
  assert.deepEqual((await ref.get()).get("receipt"), expected);
});

test("last branch capacity is atomic, inactive branches retain records, and downgrades keep active locations", async () => {
  const choices = [randomUUID(), randomUUID()];
  const create = (id) => branch("create", id, { name: "Walk-up location" });
  const results = await Promise.all(choices.map(create));
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409], JSON.stringify(results));
  const winner = assertStatus(results.find(({ status }) => status === 200)).id;
  const loser = choices.find((id) => id !== winner);
  assertStatus(await create(winner));
  for (const status of ["open", "draft", "confirmed"]) {
    await db.doc(`orders/${winner}`).set({ cafeId, branchId: winner, status, paymentStatus: "unpaid" });
    assertStatus(await branch("deactivate", winner), 409);
  }
  const table = db.doc(`tables/${winner}`);
  await db.doc(`orders/${winner}`).update({ status: "completed", paymentStatus: "paid" });
  await db.doc(`bills/${winner}`).set({ cafeId, branchId: winner, paymentStatus: "paid" });
  await table.set({ cafeId, branchId: winner, status: "available", activeOrderId: "unresolved" });
  assertStatus(await branch("deactivate", winner), 409);
  await table.update({ activeOrderId: null, status: "occupied" });
  assertStatus(await branch("deactivate", winner), 409);
  await table.update({ status: "available" });
  await db.doc(`subscriptions/${cafeId}`).update({ planId: "starter" });
  assertStatus(await create(loser), 409);
  assertStatus(await branch("deactivate", winner));
  assertStatus(await branch("deactivate", winner));
  assertStatus(await branch("activate", winner), 409);
  assert.equal((await db.doc(`branches/${ids.annex}`).get()).get("status"), "active");
  assert.equal((await db.doc(`orders/${winner}`).get()).get("status"), "completed");
  assert.equal((await db.doc(`bills/${winner}`).get()).exists, true);
  await db.doc(`subscriptions/${cafeId}`).update({ planId: "growth" });
  assertStatus(await branch("activate", winner));
  assertStatus(await branch("deactivate", winner));
});

test("new staff setup reserves one seat, verifies the mailbox, blocks other identities and revokes an existing session", async () => {
  const id = randomUUID();
  const email = `staff-${id}@example.invalid`;
  assertStatus(await staffRecord("create", id, employee(email)));
  assertStatus(await staffRecord("edit", id, employee(email, ids.outside)), 409);
  assertStatus(await staffRecord("edit", id, { ...employee(email), userId: accounts.outsider.uid }), 400);
  await assert.rejects(setDoc(doc(accounts.owner.firestore, "staffProfiles", randomUUID()), { cafeId }), { code: "permission-denied" });
  assertStatus(await access("activate", id, "cafe_staff", "admin"), 403);
  assertStatus(await access("activate", id, "cafe_staff", "outsider"), 403);
  assertStatus(await access("activate", id, "cafe_owner"), 400);
  const results = await Promise.all([access("activate", id, "cafe_staff"), access("activate", id, "cafe_staff")]);
  assert.deepEqual(results.map((result) => assertStatus(result).email).sort(), ["emulator", "recent"]);
  const account = await adminAuth.getUserByEmail(email);
  assert.equal(account.emailVerified, false);
  assert.equal((await staffRef(id).get()).get("userId"), null);
  assert.equal((await membership(cafeId, account.uid).get()).exists, false);
  assert.equal((await codes(email, "PASSWORD_RESET")).length, 1);
  assert.equal(assertStatus(await access("resend", id)).email, "recent");
  await assert.rejects(getDocFromServer(doc(accounts.owner.firestore, "staffAccessInvitations", id)), { code: "permission-denied" });
  await assert.rejects(getDocFromServer(doc(accounts.owner.firestore, "cafes", cafeId, "management", "capacity")), { code: "permission-denied" });
  assertStatus(await staffInvite("accept", "outsider", id), 403);
  await ageSetupAttempts(id);
  assert.equal(assertStatus(await access("resend", id)).email, "emulator");
  const reset = (await codes(email, "PASSWORD_RESET")).at(-1);
  const auth = getAuth(accounts.staff.client);
  await confirmPasswordReset(auth, reset.oobCode, password);
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  accounts.newStaff = { user };
  if (!user.emailVerified) {
    assertStatus(await staffInvite("accept", "newStaff", id), 403);
    await sendEmailVerification(user);
    await applyActionCode(auth, (await codes(email, "VERIFY_EMAIL")).at(-1).oobCode);
    await user.reload();
    await user.getIdToken(true);
  }
  assert.equal(assertStatus(await staffInvite("list", "newStaff")).invitations[0].id, id);
  const accepts = await Promise.all([staffInvite("accept", "newStaff", id), staffInvite("accept", "newStaff", id)]);
  for (const result of accepts) assert.equal(assertStatus(result).cafeId, cafeId);
  assert.equal((await staffRef(id).get()).get("userId"), account.uid);
  assert.equal((await membership(cafeId, account.uid).get()).get("role"), "cafe_staff");
  assert.equal((await db.doc(`users/${account.uid}`).get()).get("status"), "active");
  assert.equal(assertStatus(await access("reset", id)).email, "emulator");
  assertStatus(await staffRecord("employment", id), 400);
  assertStatus(await request("/api/staff", { body: { cafeId, id, action: "employment", status: "inactive" } }));
  assert.equal((await membership(cafeId, account.uid).get()).get("status"), "suspended");
  assertStatus(await access("activate", id, "cafe_staff"), 409);
  assertStatus(await request("/api/staff", { body: { cafeId, id, action: "employment", status: "active" } }));
  assert.equal((await membership(cafeId, account.uid).get()).get("status"), "suspended");
  const resetCount = (await codes(email, "PASSWORD_RESET")).length;
  assert.equal(assertStatus(await access("activate", id, "cafe_staff")).email, "recent");
  assert.equal((await inviteRef(id).get()).get("status"), "accepted");
  assert.equal((await codes(email, "PASSWORD_RESET")).length, resetCount);
  await ageSetupAttempts(id);
  assert.equal(assertStatus(await access("activate", id, "cafe_staff")).email, "emulator");
  assertStatus(await staffInvite("accept", "newStaff", id));
  assertStatus(await access("revoke", id));
  assertStatus(await access("revoke", id));
  assert.equal((await adminAuth.getUser(account.uid)).disabled, false);
  delete accounts.newStaff;
});

test("an existing verified identity explicitly joins a second cafe and retains its other membership after revoke", async () => {
  const id = randomUUID();
  const shared = accounts.outsider;
  await adminAuth.updateUser(shared.uid, { emailVerified: true });
  await shared.user.reload();
  await shared.user.getIdToken(true);
  assertStatus(await staffRecord("create", id, employee(shared.email, ids.annex)));
  assertStatus(await access("activate", id, "cafe_admin"));
  const duplicate = randomUUID();
  assertStatus(await staffRecord("create", duplicate, employee(shared.email)));
  assertStatus(await access("activate", duplicate, "cafe_staff"), 409);
  assertStatus(await staffInvite("accept", "owner", id), 403);
  assert.equal((await membership(cafeId, shared.uid).get()).exists, false);
  assertStatus(await staffInvite("accept", "outsider", id));
  const denied = db.doc(`orders/${id}-other`);
  const allowed = db.doc(`orders/${id}-assigned`);
  await Promise.all([
    denied.set({ cafeId, branchId: ids.main }), allowed.set({ cafeId, branchId: ids.annex }),
  ]);
  await assert.rejects(getDocFromServer(doc(shared.firestore, denied.path)), { code: "permission-denied" });
  assert.equal((await getDocFromServer(doc(shared.firestore, allowed.path))).exists(), true);
  assertStatus(await request("/api/analytics/performance", { who: "outsider", body: {
    cafeId, branchId: ids.main, preset: "today", from: "2026-01-01", through: "2026-01-01",
  } }), 403);
  assertStatus(await access("reset", id, undefined, "outsider"), 403);
  assertStatus(await request("/api/customers/remediation", { who: "outsider", body: { cafeId, action: "review" } }), 403);
  assertStatus(await access("manage", id, "cafe_staff"));
  assertStatus(await staffRecord("edit", id, employee(shared.email)));
  assert.equal((await membership(cafeId, shared.uid).get()).get("role"), "cafe_staff");
  assert.deepEqual((await membership(cafeId, shared.uid).get()).get("branchIds"), [ids.main]);
  assert.equal((await membership(cafeId, shared.uid).get()).get("defaultBranchId"), ids.main);
  const existingToken = await shared.user.getIdToken();
  assertStatus(await access("revoke", id));
  assert.equal(await shared.user.getIdToken(), existingToken);
  await assert.rejects(getDocFromServer(doc(shared.firestore, denied.path)), { code: "permission-denied" });
  assertStatus(await request("/api/sales/open", { who: "outsider", body: {
    cafeId, branchId: ids.main, id: randomUUID(), mutationId: randomUUID(), revision: 0, orderType: "takeaway",
    customerId: null, tableId: null, notes: null, items: [{ menuItemId: ids.latte, quantity: 1, unitPriceNpr: 600 }],
  } }), 403);
  assert.equal((await membership(ids.outside, shared.uid).get()).get("status"), "active");
  assert.equal((await getDocFromServer(doc(shared.firestore, "branches", ids.outside))).exists(), true);
  assert.equal((await adminAuth.getUser(shared.uid)).disabled, false);
  const audit = await db.collection(`cafes/${cafeId}/managementAudit`).where("targetId", "==", id).get();
  assert.ok(audit.docs.some((entry) => entry.get("action") === "staff.access.revoke" && entry.get("actorId") === accounts.owner.uid));
  assert.ok(audit.docs.some((entry) => entry.get("action") === "staff.access.accept" && entry.get("actorId") === shared.uid));
});

test("a pre-existing unverified password account must recover its credentials before accepting", async () => {
  const id = randomUUID();
  const email = `pre-existing-${id}@example.invalid`;
  const original = await adminAuth.createUser({ email, password, emailVerified: false });
  assertStatus(await staffRecord("create", id, employee(email)));
  assertStatus(await access("activate", id, "cafe_staff"));
  const auth = getAuth(accounts.staff.client);
  const existing = await signInWithEmailAndPassword(auth, email, password);
  accounts.newStaff = existing;
  await sendEmailVerification(existing.user);
  await applyActionCode(auth, (await codes(email, "VERIFY_EMAIL")).at(-1).oobCode);
  await existing.user.reload();
  await existing.user.getIdToken(true);
  assert.match(assertStatus(await staffInvite("accept", "newStaff", id), 409).message, /new password/);
  assert.equal((await membership(cafeId, original.uid).get()).exists, false);
  // Firebase stores valid-since timestamps with second precision.
  const required = (await inviteRef(id).get()).get("credentialNotBefore");
  const wait = required * 1000 - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait + 50));
  const code = (await codes(email, "PASSWORD_RESET")).at(-1).oobCode;
  const recovered = "Synthetic-Recovery-447!";
  await confirmPasswordReset(auth, code, recovered);
  accounts.newStaff = await signInWithEmailAndPassword(auth, email, recovered);
  assertStatus(await staffInvite("accept", "newStaff", id));
  assertStatus(await request("/api/staff", { body: { cafeId, id, action: "employment", status: "inactive" } }));
  assert.equal((await membership(cafeId, original.uid).get()).get("status"), "suspended");
  delete accounts.newStaff;
});

test("employment and seat capacity enforce live subscription status and survive plan changes", async () => {
  const subscription = db.doc(`subscriptions/${cafeId}`);
  await subscription.update({ planId: "starter" });
  const admission = await Promise.all([randomUUID(), randomUUID(), randomUUID()].map((id) => staffRecord(
    "create", id, employee(`capacity-${id}@example.invalid`),
  )));
  assert.equal(admission.filter(({ status }) => status === 200).length, 1, JSON.stringify(admission));
  assert.equal(admission.filter(({ status }) => status === 409).length, 2, JSON.stringify(admission));
  await subscription.update({ planId: "growth" });
  const candidates = [randomUUID(), randomUUID()];
  for (const id of candidates) assertStatus(await staffRecord("create", id, employee(`seat-${id}@example.invalid`)));
  for (let i = 0; i < 2; i++) {
    const uid = randomUUID();
    await membership(cafeId, uid).set({ cafeId, userId: uid, role: "cafe_staff", status: "active", branchIds: [ids.main] });
  }
  await subscription.update({ planId: "starter" });
  const allocations = await Promise.all(candidates.map((id) => access("activate", id, "cafe_staff")));
  assert.deepEqual(allocations.map(({ status }) => status).sort(), [200, 409], JSON.stringify(allocations));
  const winner = allocations.find(({ status }) => status === 200).data.id;
  const usage = assertStatus(await request("/api/workspace-usage", { body: { cafeId } }));
  assert.deepEqual(usage, { branches: 2, staff: 5, activeEmployees: 7 });
  await subscription.update({ status: "trial", trialEndsAt: new Date(0) });
  assertStatus(await access("resend", winner), 403);
  assertStatus(await branch("create", randomUUID(), { name: "Expired trial" }), 403);
  assertStatus(await staffRecord("create", randomUUID(), employee(null)), 403);
  await subscription.update({ status: "suspended" });
  assertStatus(await access("revoke", winner));
  assertStatus(await branch("edit", ids.main, { name: "Primary while suspended" }));
  assertStatus(await request("/api/workspace-usage", { who: "outsider", body: { cafeId } }), 403);
  await subscription.update({ status: "active", planId: "pro" });
  assertStatus(await access("activate", candidates.find((id) => id !== winner), "cafe_staff"));
});

test("pending cafe owners cannot prepare a staff identity, reserve an email or send setup", async () => {
  const cafe = db.doc(`cafes/${ids.outside}`);
  const id = randomUUID();
  const email = `pending-${id}@example.invalid`;
  const submit = (body) => request("/api/staff", { who: "outsider", body: { cafeId: ids.outside, id, ...body } });
  await cafe.update({ status: "pending" });
  try {
    assertStatus(await submit({ action: "create", fields: employee(email, ids.outside) }));
    assert.match(assertStatus(await submit({ operation: "access", action: "activate", role: "cafe_staff" }), 403).message, /active cafe/);
    assert.equal((await inviteRef(id).get()).exists, false);
    assert.equal((await staffEmailBudget(ids.outside).get()).exists, false);
    await assert.rejects(adminAuth.getUserByEmail(email), { code: "auth/user-not-found" });
    assert.equal((await codes(email, "PASSWORD_RESET")).length, 0);
  } finally {
    await cafe.update({ status: "active" });
  }
});

test("concurrent staff invitations share one cafe email budget before account preparation", async () => {
  const attemptedAt = Date.now() - 120_000;
  const attempts = Array.from({ length: 19 }, () => ({ staffId: randomUUID(), kind: "recovery", attemptedAt }));
  attempts.push({ staffId: randomUUID(), kind: "setup", attemptedAt: Date.now() - 86_500_000 });
  await staffEmailBudget().set({ attempts });
  const candidates = [randomUUID(), randomUUID()].map((id) => ({ id, email: `budget-${id}@example.invalid` }));
  for (const { id, email } of candidates) assertStatus(await staffRecord("create", id, employee(email)));
  const results = await Promise.all(candidates.map(({ id }) => access("activate", id, "cafe_staff")));
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 429], JSON.stringify(results));
  const winner = candidates[results.findIndex(({ status }) => status === 200)];
  const loser = candidates[results.findIndex(({ status }) => status === 429)];
  assert.equal((await codes(winner.email, "PASSWORD_RESET")).length, 1);
  assert.equal((await codes(loser.email, "PASSWORD_RESET")).length, 0);
  assert.equal((await inviteRef(loser.id).get()).exists, false);
  await assert.rejects(adminAuth.getUserByEmail(loser.email), { code: "auth/user-not-found" });
  assert.equal((await staffEmailBudget().get()).get("attempts").length, 20);
  await assert.rejects(getDocFromServer(doc(accounts.owner.firestore, staffEmailBudget().path)), { code: "permission-denied" });
  assertStatus(await access("revoke", winner.id));
  assertStatus(await access("activate", loser.id, "cafe_staff"), 429);
});
