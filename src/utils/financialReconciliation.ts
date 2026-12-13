import type { DailyAnalytics, ProfitAnalytics } from "@/types/analytics";

export const salesLessExpensesLabel = "Net sales less recorded expenses";

export type CostRollup = Pick<ProfitAnalytics, "branchId" | "periodKey" | "revenuePaisa" | "estimatedFoodCostPaisa" | "unknownCostUnits">;
type SalesRollup = Pick<DailyAnalytics, "branchId" | "businessDate" | "netSalesPaisa" | "itemQuantity" | "orderCount">;

export type CostReconciliation = {
  status: "empty" | "complete" | "partial" | "absent" | "unreconciled";
  coverage: number | null;
  missingUnits: number | null;
  foodCostPaisa: number | null;
  grossProfitPaisa: number | null;
};

const unavailable = { coverage: null, missingUnits: null, foodCostPaisa: null, grossProfitPaisa: null };
const branchDay = (branch: string | null, day: string) => JSON.stringify([branch, day]);
const nonnegativeInteger = (value: number) => Number.isSafeInteger(value) && value >= 0;

export function reconcileSaleCosts(sales: readonly SalesRollup[], costs: readonly CostRollup[]): CostReconciliation {
  const mismatch = { ...unavailable, status: "unreconciled" as const };
  const byDay = new Map<string, CostRollup>();
  for (const cost of costs) {
    const key = branchDay(cost.branchId, cost.periodKey);
    if (byDay.has(key)) return mismatch;
    byDay.set(key, cost);
  }

  let soldUnits = 0;
  let missingUnits = 0;
  let revenue = 0;
  let foodCost = 0;
  for (const sale of sales) {
    if (!sale.orderCount && sale.netSalesPaisa === 0 && sale.itemQuantity === 0) continue;
    const key = branchDay(sale.branchId, sale.businessDate);
    const cost = byDay.get(key);
    if (!cost || !nonnegativeInteger(sale.netSalesPaisa) || !nonnegativeInteger(sale.itemQuantity) || !sale.itemQuantity
      || cost.revenuePaisa !== sale.netSalesPaisa || !nonnegativeInteger(cost.estimatedFoodCostPaisa)
      || !nonnegativeInteger(cost.unknownCostUnits) || cost.unknownCostUnits > sale.itemQuantity
      || (cost.unknownCostUnits === sale.itemQuantity && cost.estimatedFoodCostPaisa !== 0)) return mismatch;
    soldUnits += sale.itemQuantity;
    missingUnits += cost.unknownCostUnits;
    revenue += sale.netSalesPaisa;
    foodCost += cost.estimatedFoodCostPaisa;
    byDay.delete(key);
  }

  // Expense-only profit rows can exist without a corresponding daily sales row.
  if ([...byDay.values()].some((row) => row.revenuePaisa !== 0 || row.unknownCostUnits !== 0 || row.estimatedFoodCostPaisa !== 0)
    || ![soldUnits, revenue, foodCost].every(nonnegativeInteger)) return mismatch;
  if (!soldUnits) return { ...unavailable, status: "empty" };

  const coverage = 100 * (soldUnits - missingUnits) / soldUnits;
  if (missingUnits) return { ...unavailable, status: missingUnits === soldUnits ? "absent" : "partial", coverage, missingUnits };
  return { status: "complete", coverage, missingUnits, foodCostPaisa: foodCost, grossProfitPaisa: revenue - foodCost };
}

export function incompleteCostMessage(status: CostReconciliation["status"]) {
  switch (status) {
    case "partial": return "Some sold units have no cost estimate.";
    case "absent": return "No sold units have a recorded cost estimate.";
    case "unreconciled": return "Cost records could not be reconciled with this period’s sales.";
    default: return null;
  }
}
