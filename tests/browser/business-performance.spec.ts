import assert from "node:assert/strict";
import { test } from "@playwright/test";
import { performancePeriods, performanceGranularity, performanceChange, validatePerformanceRange } from "../../src/utils/businessPerformance";
import { nepalDateInput } from "../../src/utils/nepalDate";

const today = nepalDateInput(new Date("2026-12-04T18:15:00Z"));
const inputs = [
  ["today", "2026-12-05", "2026-12-05", "2026-12-04", "2026-12-04", "hourly"],
  ["yesterday", "2026-12-04", "2026-12-04", "2026-12-03", "2026-12-03", "hourly"],
  ["last-7-days", "2026-11-29", "2026-12-05", "2026-11-22", "2026-11-28", "daily"],
  ["last-30-days", "2026-11-06", "2026-12-05", "2026-10-07", "2026-11-05", "daily"],
  ["this-week", "2026-11-29", "2026-12-05", "2026-11-22", "2026-11-28", "daily"],
  ["last-week", "2026-11-22", "2026-11-28", "2026-11-15", "2026-11-21", "daily"],
  ["this-month", "2026-12-01", "2026-12-05", "2026-11-01", "2026-11-05", "daily"],
  ["last-month", "2026-11-01", "2026-11-30", "2026-10-01", "2026-10-31", "daily"],
  ["last-3-months", "2026-09-06", "2026-12-05", "2026-06-06", "2026-09-05", "weekly"],
  ["last-6-months", "2026-06-06", "2026-12-05", "2025-12-06", "2026-06-05", "monthly"],
  ["this-quarter", "2026-10-01", "2026-12-05", "2026-07-01", "2026-09-04", "weekly"],
  ["last-quarter", "2026-07-01", "2026-09-30", "2026-04-01", "2026-06-30", "weekly"],
  ["this-year", "2026-01-01", "2026-12-05", "2025-01-01", "2025-12-05", "monthly"],
  ["last-year", "2025-01-01", "2025-12-31", "2024-01-01", "2024-12-31", "monthly"],
  ["custom", "2026-11-27", "2026-12-02", "2026-11-21", "2026-11-26", "daily"],
] as const;

test("performance presets resolve Nepal dates, previous periods and chart grouping", () => {
  assert.equal(today, "2026-12-05");
  for (const [preset, from, through, previousFrom, previousThrough, grouping] of inputs) {
    const actual = performancePeriods(preset, today, { from, through });
    assert.deepEqual(actual, { range: { from, through }, previous: { from: previousFrom, through: previousThrough } }, preset);
    assert.equal(performanceGranularity(preset, actual.range), grouping, preset);
  }
});

test("custom range validation, chart boundaries and zero comparisons", () => {
  assert.match(validatePerformanceRange({ from: today, through: "2026-12-04" }, today) ?? "", /Start date/);
  assert.match(validatePerformanceRange({ from: "2026-02-31", through: today }, today) ?? "", /valid dates/);
  assert.match(validatePerformanceRange({ from: "2025-11-01", through: today }, today) ?? "", /366 days/);
  assert.match(validatePerformanceRange({ from: today, through: "2026-12-06" }, today) ?? "", /Nepal time/);
  assert.equal(validatePerformanceRange({ from: "2024-01-01", through: "2024-12-31" }, today), null);
  for (const [through, granularity] of [["2026-01-02", "hourly"], ["2026-01-03", "daily"], ["2026-02-14", "daily"],
    ["2026-02-15", "weekly"], ["2026-06-29", "weekly"], ["2026-06-30", "monthly"]]) {
    assert.equal(performanceGranularity("custom", { from: "2026-01-01", through }), granularity);
  }
  assert.deepEqual(performanceChange(900, 0, false), { absolute: 900, percentage: null, label: "New" });
  assert.deepEqual(performanceChange(0, 0, false), { absolute: 0, percentage: null, label: "No prior data" });
  assert.deepEqual(performanceChange(-900, 0, true), { absolute: -900, percentage: null, label: null });
  assert.deepEqual(performanceChange(-100, -200, true), { absolute: 100, percentage: 50, label: null });
});
