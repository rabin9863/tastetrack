import assert from "node:assert/strict";
import { test } from "node:test";
import { staffLoginStatus } from "../../src/utils/staffLoginStatus.ts";

const active = { employmentStatus: "active" };
const now = new Date("2026-12-29T00:00:00Z");

test("pending access stays pending before expiry and expires at the deadline", () => {
  const staff = { ...active, loginState: "pending" };
  assert.equal(staffLoginStatus(staff, undefined, new Date(now.getTime() + 1), now), "pending");
  assert.equal(staffLoginStatus(staff, undefined, now, now), "expired");
});

test("the canonical membership determines effective access and flags legacy inactive employees", () => {
  assert.equal(staffLoginStatus({ ...active, loginState: "active" }, undefined, null), "none");
  assert.equal(staffLoginStatus(active, { status: "invited" }, null), "setup_required");
  assert.equal(staffLoginStatus(active, { status: "active" }, null), "active");
  assert.equal(staffLoginStatus(active, { status: "suspended" }, null), "revoked");
  assert.equal(staffLoginStatus({ employmentStatus: "inactive" }, { status: "active" }, null), "review");
  assert.equal(staffLoginStatus({ ...active, loginState: "revoked" }, undefined, null), "revoked");
});
