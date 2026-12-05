import { analyticsRangeLength, historyStart, shiftAnalyticsDay, type AnalyticsRange } from "@/utils/analyticsView";
import { nepalStartOfDay } from "@/utils/nepalDate";

export const performancePresets = {
  today: "Today", yesterday: "Yesterday", "last-7-days": "Last 7 Days", "last-30-days": "Last 30 Days",
  "this-week": "This Week", "last-week": "Last Week", "this-month": "This Month", "last-month": "Last Month",
  "last-3-months": "Last 3 Months", "last-6-months": "Last 6 Months",
  "this-quarter": "This Quarter", "last-quarter": "Last Quarter",
  "this-year": "This Year", "last-year": "Last Year", custom: "Custom Range",
} as const;
export type PerformancePreset = keyof typeof performancePresets;
export type PerformanceGranularity = "hourly" | "daily" | "weekly" | "monthly";
export const maxPerformanceDays = 366;

export function validatePerformanceRange(range: AnalyticsRange, today: string, earliest?: string) {
  try {
    nepalStartOfDay(range.from);
    nepalStartOfDay(range.through);
  } catch { return "Enter two valid dates."; }
  if (range.from > range.through) return "Start date must be on or before the end date.";
  if (range.through > today) return "End date must be today or earlier in Nepal time.";
  if (earliest && range.from < earliest) return "Choose dates within your plan’s analytics history.";
  if (analyticsRangeLength(range) > maxPerformanceDays) return `Choose a range of up to ${maxPerformanceDays} days.`;
  return null;
}

export function performanceWeekStart(day: string) {
  return shiftAnalyticsDay(day, -new Date(`${day}T00:00:00Z`).getUTCDay());
}

function monthStart(date: string, shift = 0) {
  const value = new Date(`${date.slice(0, 7)}-01T00:00:00Z`);
  value.setUTCMonth(value.getUTCMonth() + shift);
  return value.toISOString().slice(0, 10);
}

function precedingDays(range: AnalyticsRange) {
  return { from: shiftAnalyticsDay(range.from, -analyticsRangeLength(range)), through: shiftAnalyticsDay(range.from, -1) };
}

export function performancePeriods(preset: PerformancePreset, today: string, custom: AnalyticsRange) {
  if (preset === "today" || preset === "yesterday" || preset === "last-7-days" || preset === "last-30-days" || preset === "custom") {
    const end = preset === "yesterday" ? shiftAnalyticsDay(today, -1) : today;
    const days = preset === "last-7-days" ? 7 : preset === "last-30-days" ? 30 : 1;
    const range = preset === "custom" ? custom : { from: shiftAnalyticsDay(end, 1 - days), through: end };
    return { range, previous: precedingDays(range) };
  }
  if (preset === "last-3-months" || preset === "last-6-months") {
    const months = preset === "last-3-months" ? 3 : 6;
    const through = historyStart(today, months)!;
    return { range: { from: shiftAnalyticsDay(through, 1), through: today },
      previous: { from: shiftAnalyticsDay(historyStart(through, months)!, 1), through } };
  }
  const week = preset.endsWith("-week");
  const months = preset.endsWith("-year") ? 12 : preset.endsWith("-quarter") ? 3 : 1;
  const currentStart = week ? performanceWeekStart(today) : monthStart(today, -((Number(today.slice(5, 7)) - 1) % months));
  const shift = (date: string) => week ? shiftAnalyticsDay(date, -7) : monthStart(date, -months);
  const completed = preset.startsWith("last-");
  const from = completed ? shift(currentStart) : currentStart;
  const range = { from, through: completed ? shiftAnalyticsDay(currentStart, -1) : today };
  const previousFrom = shift(from);
  const previousEnd = shiftAnalyticsDay(from, -1);
  const equalElapsed = shiftAnalyticsDay(previousFrom, analyticsRangeLength(range) - 1);
  return { range, previous: { from: previousFrom, through: completed || previousEnd < equalElapsed ? previousEnd : equalElapsed } };
}

export function performanceGranularity(preset: PerformancePreset, range: AnalyticsRange): PerformanceGranularity {
  if (preset === "today" || preset === "yesterday") return "hourly";
  if (preset === "last-6-months" || preset.endsWith("-year")) return "monthly";
  if (preset === "last-3-months" || preset.endsWith("-quarter")) return "weekly";
  if (preset !== "custom") return "daily";
  const days = analyticsRangeLength(range);
  return days <= 2 ? "hourly" : days <= 45 ? "daily" : days <= 180 ? "weekly" : "monthly";
}

export function performanceChange(current: number, previous: number | null, priorActivity: boolean) {
  if (previous === null) return { absolute: null, percentage: null, label: "No prior data" };
  const absolute = current - previous;
  if (previous === 0) {
    return { absolute, percentage: null, label: !priorActivity && current === 0 ? "No prior data"
      : current > 0 ? "New" : null };
  }
  return { absolute, percentage: absolute / Math.abs(previous) * 100, label: null };
}
