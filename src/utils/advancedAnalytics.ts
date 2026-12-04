import { analyticsRangeLength } from "@/utils/analyticsView";
import { costCoverage } from "@/utils/menuCost";

export const rfmSegments = {
  Champions: "Recently visited, buy often, and spend more than their peers.",
  "Loyal Customers": "Repeat buyers who have visited reasonably recently.",
  "Potential Loyalists": "Recent repeat buyers who are still building a purchase history.",
  "New Customers": "Made their first paid visit recently.",
  Promising: "Visited recently and have only a small purchase history.",
  "Need Attention": "Their recent visit pattern has slowed.",
  "At Risk": "Previously frequent or high-spending customers whose last visit was at least 60 days ago.",
  Lost: "Last visited 120 or more days ago.",
} as const;
export type RfmSegment = keyof typeof rfmSegments;

export interface RfmInput {
  id: string;
  name: string;
  lastVisit: string;
  orders: number;
  spendPaisa: number;
}

function quintileScores(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const scores = new Map<number, number>();
  for (let start = 0; start < sorted.length;) {
    let end = start + 1;
    while (end < sorted.length && sorted[end] === sorted[start]) end++;
    const percentile = (start + end) / (2 * sorted.length);
    scores.set(sorted[start], Math.min(5, Math.floor(5 * percentile) + 1));
    start = end;
  }
  return scores;
}

function recencyScore(days: number) {
  return days <= 7 ? 5 : days <= 14 ? 4 : days <= 30 ? 3 : days <= 60 ? 2 : 1;
}

export function rfmSegment(days: number, orders: number, r: number, f: number, m: number): RfmSegment {
  if (days >= 120) return "Lost";
  if (days >= 60) return f >= 4 || m >= 4 ? "At Risk" : "Need Attention";
  if (days <= 14 && orders === 1) return "New Customers";
  if (r >= 4 && f >= 4 && m >= 4) return "Champions";
  if (r >= 3 && f >= 4) return "Loyal Customers";
  if (r >= 4 && orders >= 2) return "Potential Loyalists";
  if (r >= 3) return "Promising";
  return "Need Attention";
}

export function scoreRfm(inputs: RfmInput[], businessDate: string) {
  const rows = inputs.map((row) => ({
    ...row, recency: Math.max(0, analyticsRangeLength({ from: row.lastVisit, through: businessDate }) - 1),
  }));
  const quantiles = rows.length >= 10;
  const rScores = quintileScores(rows.map(({ recency }) => -recency));
  const fScores = quintileScores(rows.map(({ orders }) => orders));
  const mScores = quintileScores(rows.map(({ spendPaisa }) => spendPaisa));
  return rows.map((row) => {
    const { recency, orders, spendPaisa } = row;
    const r = quantiles ? rScores.get(-recency)! : recencyScore(recency);
    const f = quantiles ? fScores.get(orders)! : 1 + [2, 4, 6, 10].filter((threshold) => orders >= threshold).length;
    const m = quantiles ? mScores.get(spendPaisa)! : 1 + [30_000, 75_000, 150_000, 300_000].filter((threshold) => spendPaisa >= threshold).length;
    return { ...row, r, f, m, segment: rfmSegment(recency, orders, r, f, m) };
  }).sort((a, b) => b.spendPaisa - a.spendPaisa || a.id.localeCompare(b.id));
}

export const menuRecommendations = {
  Star: "Maintain visibility and availability.",
  Plowhorse: "Review portion size or ingredient cost.",
  Puzzle: "Consider promotion or placement.",
  Dog: "Review whether the item should remain on the menu.",
} as const;
export type MenuQuadrant = keyof typeof menuRecommendations;

export interface MenuEngineeringInput {
  id: string;
  name: string;
  units: number;
  revenuePaisa: number;
  costPaisa: number;
  unknownCostUnits: number;
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function classifyMenu(inputs: MenuEngineeringInput[], completePeriod: boolean) {
  const rows = inputs.map((item) => ({
    ...item, coverage: costCoverage(item.units, item.unknownCostUnits),
    marginPaisa: item.units > 0 && item.unknownCostUnits === 0 ? (item.revenuePaisa - item.costPaisa) / item.units : null,
  }));
  const eligible = rows.filter((row) => row.marginPaisa != null);
  const units = rows.reduce((sum, row) => sum + row.units, 0);
  const thresholds = completePeriod && eligible.length >= 2
    ? { units: median(eligible.map((row) => row.units)), marginPaisa: median(eligible.map((row) => row.marginPaisa!)) } : null;
  return {
    thresholds,
    rows: rows.map((row) => {
      const quadrant: MenuQuadrant | null = !thresholds || row.marginPaisa == null ? null
        : row.units >= thresholds.units
          ? row.marginPaisa >= thresholds.marginPaisa ? "Star" : "Plowhorse"
          : row.marginPaisa >= thresholds.marginPaisa ? "Puzzle" : "Dog";
      return { ...row, popularity: units ? row.units * 100 / units : 0, quadrant };
    }).sort((a, b) => b.units - a.units || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)),
  };
}

export type RfmRow = ReturnType<typeof scoreRfm>[number];
export type RfmReport = { rows: RfmRow[]; unresolved: number; businessDate: string };
export type MenuEngineeringReport = ReturnType<typeof classifyMenu> & { missingDays: string[] };
