import { orderBy, where } from "firebase/firestore";
import { analyticsCollections, analyticsFeatures, analyticsPermissions, type AnalyticsKind } from "@/config/analytics";
import { hasPlanFeature, type SubscriptionPlan } from "@/config/plans";
import { hasPermission } from "@/config/roles";
import { listCoreRecords, type CoreCursor } from "@/services/coreFirestore";
import type { UserRole } from "@/types";
import type { AnalyticsRecords, AnalyticsScope } from "@/types/analytics";
import { divideRounded } from "@/utils/saleMath";

const sortFields = {
  daily: "businessDate", monthly: "businessMonth", hourly: "hourKey", products: "unitsSold",
  customers: "totalSpentPaisa", staff: "orderCount", inventory: "lastMovementAt", profit: "periodKey",
} as const satisfies Record<AnalyticsKind, string>;

export type AnalyticsReadScope = Omit<AnalyticsScope, "branchId"> & { branchId?: AnalyticsScope["branchId"] };
type ReadPeriod = { from?: string; through?: string; periodType?: "daily" | "monthly";
  sort?: "recent" | "waste"; pageSize?: number };

export function canReadAnalytics(kind: AnalyticsKind, role: UserRole | null, plan: SubscriptionPlan | null, active: boolean) {
  return active && hasPermission(role, analyticsPermissions[kind]) && hasPlanFeature(plan, analyticsFeatures[kind]);
}

export function listAnalytics<Kind extends AnalyticsKind>(
  kind: Kind, scope: AnalyticsReadScope, cursor: CoreCursor | null = null, period: ReadPeriod = {},
) {
  const sort = kind === "customers" && period.sort === "recent" ? "lastVisitAt"
    : kind === "inventory" && period.sort === "waste" ? "wasteCostPaisa" : sortFields[kind];
  const range = kind === "daily" || kind === "monthly" || kind === "hourly" || kind === "profit";
  return listCoreRecords<AnalyticsRecords[Kind]>(analyticsCollections[kind], scope.cafeId, cursor, [
    ...(scope.branchId !== undefined ? [where("branchId", "==", scope.branchId)] : []),
    ...(kind === "inventory" && period.sort === "waste" ? [where("wasteCostPaisa", ">", 0)] : []),
    ...(kind === "profit" ? [where("periodType", "==", period.periodType ?? "daily")] : []),
    ...(range && period.from ? [where(sort, ">=", period.from)] : []),
    ...(range && period.through ? [where(sort, "<=", period.through)] : []),
    orderBy(sort, "desc"),
  ], period.pageSize);
}

export function averagePaisa(totalPaisa: number, count: number) {
  return count > 0 ? divideRounded(BigInt(totalPaisa), count) : 0;
}

export function estimatedGrossMarginPercent(estimatedGrossProfitPaisa: number, revenuePaisa: number) {
  return revenuePaisa > 0 ? Math.round(estimatedGrossProfitPaisa / revenuePaisa * 10_000) / 100 : null;
}
