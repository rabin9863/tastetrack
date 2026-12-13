import assert from "node:assert/strict";
import { test } from "node:test";
import { reconcileSaleCosts } from "../../src/utils/financialReconciliation.ts";
import { completeCosts, costRollup, financialDay, financialSales } from "../helpers/financial-fixtures.mjs";

test("complete branch-day snapshots reconcile revenue and support a recorded zero cost", () => {
  assert.deepEqual(reconcileSaleCosts(financialSales, completeCosts), {
    status: "complete", coverage: 100, missingUnits: 0, foodCostPaisa: 30_000, grossProfitPaisa: 110_000,
  });
  assert.equal(reconcileSaleCosts([], [completeCosts[2]]).status, "empty");
});

test("partial or absent snapshots withhold food cost and gross profit", () => {
  const partial = reconcileSaleCosts(financialSales, [completeCosts[0], costRollup("annex", financialDay, 40_000, 0, 2)]);
  assert.deepEqual(partial, {
    status: "partial", coverage: 75, missingUnits: 2, foodCostPaisa: null, grossProfitPaisa: null,
  });
  const absent = reconcileSaleCosts(financialSales, [
    costRollup("main", financialDay, 100_000, 0, 5),
    costRollup("annex", financialDay, 40_000, 0, 3),
  ]);
  assert.deepEqual(absent, {
    status: "absent", coverage: 0, missingUnits: 8, foodCostPaisa: null, grossProfitPaisa: null,
  });
});

test("missing, extra, duplicate, invalid or offsetting cost rollups stay unreconciled", () => {
  for (const costs of [
    [],
    completeCosts.slice(0, 1),
    [...completeCosts, completeCosts[0]],
    [...completeCosts, costRollup("extra", financialDay, 1, 0)],
    [completeCosts[0], costRollup("annex", financialDay, 40_000, 0, 4)],
    [costRollup("main", financialDay, 99_000, 30_000), costRollup("annex", financialDay, 41_000, 0)],
  ]) {
    assert.deepEqual(reconcileSaleCosts(financialSales, costs), {
      status: "unreconciled", coverage: null, missingUnits: null, foodCostPaisa: null, grossProfitPaisa: null,
    });
  }
});
