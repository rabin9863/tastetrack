import { FieldValue, type Timestamp, type Firestore, type Transaction } from "firebase-admin/firestore";
import type { InventoryTransaction } from "@/types/coreDomain";
import { divideRounded, nprToPaisa } from "@/utils/saleMath";
import { quantityScale } from "@/utils/coreValidation";
import { aggregateDocument, increments } from "./records";

type AnalyticsMovement = Pick<InventoryTransaction, "cafeId" | "branchId" | "inventoryItemId" | "type" | "quantityMilli" | "unitCostNpr">
  & { quantityDeltaMilli: number; movementOrigin?: "checkout" | "cancellation" };

export function applyInventoryAnalytics(transaction: Transaction, db: Firestore, movement: AnalyticsMovement, historicalLatest?: Timestamp) {
  const { cafeId, branchId, inventoryItemId, type, quantityMilli, unitCostNpr, quantityDeltaMilli } = movement;
  const restored = movement.movementOrigin === "cancellation";
  const purchase = type === "purchase" && !restored;
  const waste = type === "waste";
  const cost = (purchase || waste) && unitCostNpr != null
    ? divideRounded(BigInt(nprToPaisa(unitCostNpr)) * BigInt(quantityMilli), quantityScale) : 0;
  const scope = { cafeId, branchId };
  const now = FieldValue.serverTimestamp();
  transaction.set(aggregateDocument(db, "inventory", scope, inventoryItemId), {
    ...scope, inventoryItemId, lastMovementAt: historicalLatest ?? now, updatedAt: now,
    ...increments({
      purchasedQuantityMilli: purchase ? quantityMilli : 0,
      usedQuantityMilli: type === "usage" ? quantityMilli : 0,
      wastedQuantityMilli: waste ? quantityMilli : 0,
      adjustmentQuantityMilli: type === "adjustment" ? quantityDeltaMilli : 0,
      restoredQuantityMilli: restored ? quantityMilli : 0,
      purchaseCostPaisa: purchase ? cost : 0,
      wasteCostPaisa: waste ? cost : 0,
      purchaseWithoutCostQuantityMilli: purchase && unitCostNpr == null ? quantityMilli : 0,
      wasteWithoutCostQuantityMilli: waste && unitCostNpr == null ? quantityMilli : 0,
    }),
  }, { merge: true });
}
