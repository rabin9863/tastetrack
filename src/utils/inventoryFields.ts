import { movementTypes, type InventoryItem, type MovementType } from "@/types/coreDomain";
import { boundedNumber, CoreValidationError, option, optionalText, quantityInThousandths, recordStatuses, requiredText } from "@/utils/coreValidation";

export type InventoryInput = Pick<InventoryItem, "name" | "sku" | "reorderLevel" | "estimatedUnitCostNpr" | "status">;

export interface MovementInput {
  type: MovementType;
  quantity: number;
  unitCostNpr?: number | null;
  reason?: string | null;
}

export function inventoryFields(input: InventoryInput) {
  return {
    name: requiredText(input.name, "an inventory item name", 100),
    sku: optionalText(input.sku, "a SKU", 60),
    reorderLevel: input.reorderLevel == null ? null : boundedNumber(input.reorderLevel, "Reorder level", 0, 1_000_000),
    estimatedUnitCostNpr: input.estimatedUnitCostNpr == null ? null : boundedNumber(input.estimatedUnitCostNpr, "Estimated unit cost"),
    status: option(input.status, recordStatuses, "status"),
  };
}

export function movementFields(input: MovementInput) {
  const type = option(input.type, movementTypes, "movement type");
  const quantityMilli = quantityInThousandths(input.quantity);
  if (type !== "adjustment" && quantityMilli === 0) {
    throw new CoreValidationError("Movement quantity must be greater than zero.");
  }
  return {
    type, quantityMilli,
    unitCostNpr: input.unitCostNpr == null ? null : boundedNumber(input.unitCostNpr, "Unit cost"),
    reason: type === "adjustment"
      ? requiredText(input.reason ?? "", "an adjustment reason", 500)
      : optionalText(input.reason, "a reason", 500),
  };
}
