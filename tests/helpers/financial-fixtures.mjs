export function costRollup(branchId, periodKey, revenuePaisa, estimatedFoodCostPaisa, unknownCostUnits = 0) {
  return { branchId, periodKey, revenuePaisa, estimatedFoodCostPaisa, unknownCostUnits };
}

export const financialDay = "2026-01-05";
export const financialSales = [
  { branchId: "main", businessDate: financialDay, netSalesPaisa: 100_000, itemQuantity: 5, orderCount: 3 },
  { branchId: "annex", businessDate: financialDay, netSalesPaisa: 40_000, itemQuantity: 3, orderCount: 2 },
];
export const completeCosts = [
  costRollup("main", financialDay, 100_000, 30_000),
  costRollup("annex", financialDay, 40_000, 0),
  costRollup(null, financialDay, 0, 0),
];
