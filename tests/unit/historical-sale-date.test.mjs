import assert from "node:assert/strict";
import { test } from "node:test";
import { historicalSaleTimeIssue } from "../../src/utils/historicalSaleDate.ts";

test("historical sale cutoff uses the recorded instant across Nepal midnight and explicit offsets", () => {
  const nepalMidnight = new Date("2026-12-10T00:00:00+05:45");
  assert.equal(historicalSaleTimeIssue("2026-12-09T23:59:59.999+05:45", nepalMidnight), null);
  assert.equal(historicalSaleTimeIssue("2026-12-09T18:15:00Z", nepalMidnight), null);
  assert.equal(historicalSaleTimeIssue("2026-12-10T00:00:00+05:45", nepalMidnight), null);
  assert.match(historicalSaleTimeIssue("2026-12-09T18:15:00.001Z", nepalMidnight), /future/);
  assert.match(historicalSaleTimeIssue("2026-12-10T00:01:00+05:45", nepalMidnight), /future/);
  assert.match(historicalSaleTimeIssue("invalid", nepalMidnight), /valid/);
});
