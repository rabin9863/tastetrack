import type { DailyAnalytics, HourlyAnalytics, SalesTotals } from "@/types/analytics";
import { historicalPaymentMethods, unknownSaleClassification, type HistoricalPaymentMethod } from "@/types/sales";
import { nepalStartOfDay } from "@/utils/nepalDate";
import { formatSaleNpr } from "@/utils/saleMath";

export const analyticsPresets = {
  today: "Today", yesterday: "Yesterday", week: "Last 7 days", month: "Last 30 days",
  thisMonth: "This month", previousMonth: "Previous month", custom: "Custom range",
} as const;
export type AnalyticsPreset = keyof typeof analyticsPresets;
export type AnalyticsRange = { from: string; through: string };
const dayMilliseconds = 86_400_000;
export const maxAnalyticsDays = 93;
const paymentKeys = Object.keys(historicalPaymentMethods) as HistoricalPaymentMethod[];

function dateKey(date: Date) { return date.toISOString().slice(0, 10); }
function utcDate(date: string) { return new Date(`${date}T00:00:00Z`); }

export function shiftAnalyticsDay(date: string, by: number) {
  return dateKey(new Date(utcDate(date).getTime() + by * dayMilliseconds));
}

export function analyticsRangeLength(range: AnalyticsRange) {
  return 1 + (utcDate(range.through).getTime() - utcDate(range.from).getTime()) / dayMilliseconds;
}

function monthStart(date: string, by: number) {
  const value = utcDate(date);
  value.setUTCDate(1);
  value.setUTCMonth(value.getUTCMonth() + by);
  return dateKey(value);
}

export function historyStart(today: string, months: number | null) {
  if (months == null) return undefined;
  const first = monthStart(today, -months);
  return shiftAnalyticsDay(first, Math.min(Number(today.slice(-2)) - 1,
    analyticsRangeLength({ from: first, through: shiftAnalyticsDay(monthStart(first, 1), -1) }) - 1));
}

export function presetRange(preset: Exclude<AnalyticsPreset, "custom">, today: string): AnalyticsRange {
  switch (preset) {
    case "today": return { from: today, through: today };
    case "yesterday": {
      const day = shiftAnalyticsDay(today, -1);
      return { from: day, through: day };
    }
    case "week": return { from: shiftAnalyticsDay(today, -6), through: today };
    case "month": return { from: shiftAnalyticsDay(today, -29), through: today };
    case "thisMonth": return { from: monthStart(today, 0), through: today };
    case "previousMonth": return { from: monthStart(today, -1), through: shiftAnalyticsDay(monthStart(today, 0), -1) };
  }
}

export function comparisonRange(range: AnalyticsRange, preset: AnalyticsPreset): AnalyticsRange {
  if (preset === "thisMonth" || preset === "previousMonth") {
    const from = monthStart(range.from, -1);
    const end = shiftAnalyticsDay(range.from, -1);
    const sameElapsed = shiftAnalyticsDay(from, analyticsRangeLength(range) - 1);
    return { from, through: preset === "previousMonth" || sameElapsed > end ? end : sameElapsed };
  }
  return { from: shiftAnalyticsDay(range.from, -analyticsRangeLength(range)), through: shiftAnalyticsDay(range.from, -1) };
}

export function wholeMonths(range: AnalyticsRange) {
  return range.from.endsWith("-01") && range.through === shiftAnalyticsDay(monthStart(range.through, 1), -1);
}

export function validateAnalyticsRange(range: AnalyticsRange, today: string, earliest?: string) {
  try {
    nepalStartOfDay(range.from);
    nepalStartOfDay(range.through);
  } catch { return "Enter both dates."; }
  if (range.from > range.through) return "Start date must be on or before the end date.";
  if (range.through > today) return "End date must be today or earlier in Nepal time.";
  if (earliest && range.from < earliest) return "Choose dates within your plan’s analytics history.";
  if (analyticsRangeLength(range) > maxAnalyticsDays) return `Choose a range of up to ${maxAnalyticsDays} days.`;
  return null;
}

export function comparisonText(current: number, previous: number | null) {
  if (previous == null || (!previous && !current)) return "No previous data";
  if (!previous) return "New";
  const percentage = (current - previous) / Math.abs(previous) * 100;
  return `${percentage > 0 ? "+" : ""}${percentage.toFixed(1)}%`;
}

export function emptySales(): SalesTotals {
  return {
    grossSalesPaisa: 0, netSalesPaisa: 0, discountPaisa: 0, historicalIncreasePaisa: 0, orderCount: 0, billCount: 0, itemQuantity: 0,
    discountedOrderCount: 0, fixedDiscountOrderCount: 0, percentageDiscountOrderCount: 0,
    dineInOrderCount: 0, takeawayOrderCount: 0, dineInSalesPaisa: 0, takeawaySalesPaisa: 0,
    unknownOrderTypeCount: 0, unknownOrderTypeSalesPaisa: 0,
    customerLinkedOrderCount: 0, walkInOrderCount: 0, payments: {},
  };
}

export function sumSales(rows: readonly SalesTotals[]) {
  const result = emptySales();
  const fields = Object.keys(result).filter((field) => field !== "payments") as Exclude<keyof SalesTotals, "payments">[];
  for (const row of rows) {
    for (const key of fields) result[key] += row[key] ?? 0;
    for (const method of paymentKeys) {
      const data = row.payments?.[method];
      if (!data) continue;
      const totals = result.payments[method] ??= { salesPaisa: 0, orderCount: 0 };
      totals.salesPaisa += data.salesPaisa;
      totals.orderCount += data.orderCount;
    }
  }
  return result;
}

export function orderTypeBreakdown(totals: SalesTotals) {
  return [
    { name: "Dine-in", value: totals.dineInSalesPaisa, orders: totals.dineInOrderCount },
    { name: "Takeaway", value: totals.takeawaySalesPaisa, orders: totals.takeawayOrderCount },
    ...(totals.unknownOrderTypeCount ? [
      { name: unknownSaleClassification, value: totals.unknownOrderTypeSalesPaisa, orders: totals.unknownOrderTypeCount },
    ] : []),
  ];
}

export function paymentBreakdown(totals: SalesTotals) {
  return paymentKeys.filter((method) => method !== "unknown" || Boolean(totals.payments.unknown))
    .map((method) => ({
      name: historicalPaymentMethods[method],
      value: totals.payments[method]?.salesPaisa ?? 0,
      orders: totals.payments[method]?.orderCount ?? 0,
    }));
}

const dayLabel = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "short", day: "numeric" });
const dateLabel = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", dateStyle: "medium" });
const hourLabel = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", hour: "numeric" });
export const integerLabel = new Intl.NumberFormat("en-NP");

export function formatAnalyticsDate(value: string) { return dateLabel.format(utcDate(value)); }
export function formatAnalyticsRange(range: AnalyticsRange) {
  return range.from === range.through ? formatAnalyticsDate(range.from)
    : `${formatAnalyticsDate(range.from)} – ${formatAnalyticsDate(range.through)}`;
}
export function formatPaisa(value: number) { return formatSaleNpr(value / 100); }
export function formatAnalyticsHour(hour: number) { return hourLabel.format(new Date(Date.UTC(2025, 0, 1, hour))); }

export function dailyTrend(rows: readonly DailyAnalytics[], range: AnalyticsRange) {
  const values = new Map<string, { netSalesPaisa: number; orderCount: number }>();
  for (const row of rows) {
    const value = values.get(row.businessDate) ?? { netSalesPaisa: 0, orderCount: 0 };
    value.netSalesPaisa += row.netSalesPaisa;
    value.orderCount += row.orderCount;
    values.set(row.businessDate, value);
  }
  return Array.from({ length: analyticsRangeLength(range) }, (_, index) => {
    const date = shiftAnalyticsDay(range.from, index);
    const value = values.get(date);
    return { date, label: dayLabel.format(utcDate(date)), value: (value?.netSalesPaisa ?? 0) / 100, orders: value?.orderCount ?? 0 };
  });
}

export function hourlyTrend(rows: readonly HourlyAnalytics[]) {
  const data = Array.from({ length: 24 }, (_, hour) => ({ hour, label: formatAnalyticsHour(hour), value: 0, orders: 0 }));
  for (const row of rows) {
    const column = data[row.hour];
    if (!column) continue;
    column.value += row.netSalesPaisa;
    column.orders += row.orderCount;
  }
  return data.map((row) => ({ ...row, value: row.value / 100 }));
}
