import type { InventoryItem, MenuItemIngredient } from "@/types/coreDomain";
import { nprToPaisa } from "@/utils/saleMath";

export type RecipeLine = Pick<MenuItemIngredient, "inventoryItemId" | "quantityRequired" | "unit">;
type IngredientCost = Pick<InventoryItem, "cafeId" | "status" | "unit" | "estimatedUnitCostNpr">;

export function estimateMenuCost(
  cafeId: string, direct: number | null | undefined, recipe: readonly RecipeLine[],
  inventory: ReadonlyMap<string, IngredientCost>,
) {
  let recipeCostMilliPaisa = 0;
  let complete = recipe.length > 0 && recipe.length <= 30;
  for (const line of recipe) {
    const ingredient = line && inventory.get(line.inventoryItemId);
    const rate = ingredient?.estimatedUnitCostNpr;
    const quantity = line?.quantityRequired * 1000;
    const quantityMilli = Math.round(quantity);
    if (ingredient?.cafeId !== cafeId || ingredient.status !== "active" || ingredient.unit !== line.unit
      || rate == null || !Number.isFinite(rate) || rate < 0 || rate > 1_000_000_000
      || !Number.isSafeInteger(quantityMilli) || quantityMilli <= 0 || Math.abs(quantity - quantityMilli) > 0.000001) {
      complete = false;
      break;
    }
    recipeCostMilliPaisa += quantityMilli * nprToPaisa(rate);
    if (!Number.isSafeInteger(recipeCostMilliPaisa)) {
      complete = false;
      break;
    }
  }
  const estimatedRecipeCostNpr = complete ? Math.round(recipeCostMilliPaisa / 1000) / 100 : null;
  const directCost = direct != null && Number.isFinite(direct) && direct >= 0 && direct <= 1_000_000_000 ? direct : null;
  return { estimatedRecipeCostNpr, estimatedUnitCostNpr: estimatedRecipeCostNpr ?? directCost,
    costSource: complete ? "recipe" as const : directCost == null ? "unknown" as const : "direct" as const };
}

export function costCoverage(soldUnits: number, unknownCostUnits: number) {
  return soldUnits > 0 ? 100 * Math.max(0, soldUnits - unknownCostUnits) / soldUnits : null;
}
