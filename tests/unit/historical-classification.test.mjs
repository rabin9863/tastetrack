import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const source = new URL("../../src/", import.meta.url);
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL(`${specifier.slice(2)}.ts`, source).href, context);
    }
    if (context.parentURL?.startsWith(source.href) && specifier.startsWith(".") && !specifier.endsWith(".ts")) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

const { defaultOptions, normalizeRows, reviewOptions } = await import("../../src/services/server/imports/normalize.ts");
const { emptySales, orderTypeBreakdown, paymentBreakdown, sumSales } = await import("../../src/utils/analyticsView.ts");
const baseHeaders = ["Time", "Customer", "Items", "Total"];
const baseCells = ["2026-11-10 10:00", "", "Latte x1 (NPR 100)", "100"];
const unknown = { paymentMethod: "unknown", orderType: "unknown" };
const refs = { branch: [{ id: "main", name: "Main" }], product: [], staff: [], inventory: [], customers: new Map() };

function normalize(headers, cells, edits = {}) {
  const rows = cells.map((values, index) => ({ row: index + 2, cells: values }));
  const options = reviewOptions("sales", headers, { ...defaultOptions("sales", headers, "main"), ...edits }, rows.length);
  return normalizeRows({ cafeId: "unit", type: "sales", target: "main", fileHash: "fixture", headers, rows, options, refs });
}

test("a 481-order four-column export keeps every missing classification unknown", () => {
  const result = normalize(baseHeaders, Array.from({ length: 481 }, () => baseCells));
  assert.equal(result.invalidRows, 0);
  assert.equal(result.preview.orders, 481);
  assert.equal(result.preview.normalizedCount, 481);
  assert.equal(new Set(result.records.map(({ key }) => key)).size, 481);
  assert.ok(result.records.every(({ paymentMethod, orderType, originalPaymentMethod }) =>
    paymentMethod === "unknown" && orderType === "unknown" && originalPaymentMethod === null));
  assert.deepEqual(result.preview.rows[0].sale.classification.values, unknown);
});

test("explicit CSV values outrank defaults, and selected overrides outrank both", () => {
  const headers = ["Order Type", ...baseHeaders, "Payment Method"];
  const rows = [
    ["DINE-IN", ...baseCells, "eSewa"],
    ["", ...baseCells, ""],
    ["Unknown / Not recorded", ...baseCells, "unsupported"],
  ];
  const saleDefaults = { branchId: "main", paymentMethod: "cash", orderType: "takeaway" };
  const baseline = normalize(headers, rows, { saleDefaults });
  const classifications = (result) => result.previewRows.map(({ sale }) => sale.classification.values);
  assert.equal(baseline.invalidRows, 0);
  assert.deepEqual(classifications(baseline), [
    { paymentMethod: "digital_wallet", orderType: "dine_in" },
    { paymentMethod: "cash", orderType: "takeaway" },
    unknown,
  ]);
  assert.ok(baseline.issues.some(({ message }) => message.includes("Unrecognized payment method")));
  const [first, second, third] = baseline.records.map(({ key }) => key);
  const saleOverrides = { [first]: { paymentMethod: "card" }, [third]: { orderType: "dine_in" } };
  const reviewed = normalize(headers, rows, { saleDefaults, saleOverrides });
  assert.deepEqual(classifications(reviewed), [
    { paymentMethod: "card", orderType: "dine_in" },
    { paymentMethod: "cash", orderType: "takeaway" },
    { paymentMethod: "unknown", orderType: "dine_in" },
  ]);
  assert.deepEqual(reviewed.records.map(({ key }) => key), [first, second, third]);
  assert.equal(reviewed.records[0].originalPaymentMethod, "eSewa");
  assert.throws(() => normalize(headers, rows, { saleOverrides: { [first]: { paymentMethod: "unpaid" } } }), /supported payment method/);
});

test("grouped sales take recorded values from contributing lines and allow absent fields", () => {
  const headers = ["Date", "Order Number", "Item", "Qty", "Rate", "Payment Method", "Order Type"];
  const grouped = normalize(headers, [
    ["2026-11-10", "A", "Latte", "1", "100", "", ""],
    ["2026-11-10", "A", "Cake", "1", "50", "Card", "takeout"],
    ["2026-11-10", "B", "Latte", "1", "100", "", ""],
  ]);
  assert.equal(grouped.invalidRows, 0);
  assert.equal(grouped.preview.normalizedCount, 2);
  assert.deepEqual(grouped.records[0].sourceRows, [2, 3]);
  assert.deepEqual(grouped.previewRows.map(({ sale }) => sale.classification.values), [
    { paymentMethod: "card", orderType: "takeaway" },
    unknown,
  ]);
  const namelessClassifications = normalize(headers.slice(0, -2), [["2026-11-10", "A", "Latte", "1", "100"]]);
  assert.deepEqual(namelessClassifications.previewRows[0].sale.classification.values, unknown);
});

test("known and unknown rollups sum independently alongside legacy rows", () => {
  const { unknownOrderTypeCount, unknownOrderTypeSalesPaisa, ...legacy } = emptySales();
  assert.equal(unknownOrderTypeCount + unknownOrderTypeSalesPaisa, 0);
  const totals = sumSales([
    { ...legacy, netSalesPaisa: 20000, orderCount: 1, billCount: 1, takeawaySalesPaisa: 20000, takeawayOrderCount: 1,
      payments: { cash: { salesPaisa: 20000, orderCount: 1 } } },
    { ...emptySales(), netSalesPaisa: 10000, orderCount: 1, billCount: 1, unknownOrderTypeSalesPaisa: 10000,
      unknownOrderTypeCount: 1, payments: { unknown: { salesPaisa: 10000, orderCount: 1 } } },
  ]);
  assert.equal(totals.netSalesPaisa / totals.orderCount, 15000);
  assert.equal(totals.billCount, 2);
  const unknownBreakdown = { name: "Unknown / Not recorded", value: 10000, orders: 1 };
  assert.deepEqual(orderTypeBreakdown(totals).at(-1), unknownBreakdown);
  assert.deepEqual(paymentBreakdown(totals).at(-1), unknownBreakdown);
  assert.deepEqual(paymentBreakdown(totals)[0], { name: "Cash", value: 20000, orders: 1 });
});
