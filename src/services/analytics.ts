import { orderBy, where } from "firebase/firestore";
import { analyticsCollections, analyticsFeatures, analyticsPermissions, type AnalyticsKind } from "@/config/analytics";
import { hasPlanFeature, type SubscriptionPlan } from "@/config/plans";
import { hasPermission } from "@/config/roles";
import { listCoreRecords, type CoreCursor } from "@/services/coreFirestore";
import type { UserRole } from "@/types";
import type { AnalyticsRecords, AnalyticsScope } from "@/types/analytics";
import { divideRounded } from "@/utils/saleMath";

const sortFields = { products: "unitsSold", staff: "orderCount", inventory: "lastMovementAt" } as const;

export type AnalyticsReadScope = Omit<AnalyticsScope, "branchId"> & { branchId?: AnalyticsScope["branchId"] };
type RankingOptions = { sort?: "waste"; pageSize?: number };

export function canReadAnalytics(kind: AnalyticsKind, role: UserRole | null, plan: SubscriptionPlan | null, active: boolean) {
  return active && hasPermission(role, analyticsPermissions[kind]) && hasPlanFeature(plan, analyticsFeatures[kind]);
}

export function listAnalytics<Kind extends keyof typeof sortFields>(
  kind: Kind, scope: AnalyticsReadScope, cursor: CoreCursor | null = null, options: RankingOptions = {},
) {
  const waste = kind === "inventory" && options.sort === "waste";
  return listCoreRecords<AnalyticsRecords[Kind]>(analyticsCollections[kind], scope.cafeId, cursor, [
    ...(scope.branchId !== undefined ? [where("branchId", "==", scope.branchId)] : []),
    ...(waste ? [where("wasteCostPaisa", ">", 0)] : []),
    orderBy(waste ? "wasteCostPaisa" : sortFields[kind], "desc"),
  ], options.pageSize);
}

export function averagePaisa(totalPaisa: number, count: number) {
  return count > 0 ? divideRounded(BigInt(totalPaisa), count) : 0;
}

export function estimatedGrossMarginPercent(estimatedGrossProfitPaisa: number, revenuePaisa: number) {
  return revenuePaisa > 0 ? Math.round(estimatedGrossProfitPaisa / revenuePaisa * 10_000) / 100 : null;
}
