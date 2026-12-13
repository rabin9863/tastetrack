import type { User } from "firebase/auth";
import { INVENTORY_ITEMS_COLLECTION, STAFF_PROFILES_COLLECTION } from "@/constants/firestore";
import { listAnalytics, type AnalyticsReadScope } from "@/services/analytics";
import { readCoreRecordsById, type CoreCursor } from "@/services/coreFirestore";
import type { AnalyticsRecords } from "@/types/analytics";
import { postSale } from "@/services/sales";
import type { ExpenseCategory, InventoryItem, StaffProfile } from "@/types/coreDomain";
import { type AnalyticsRange, wholeMonths } from "@/utils/analyticsView";
import type { CostReconciliation } from "@/utils/financialReconciliation";

export function readDailySales(user: User, scope: AnalyticsReadScope, range: AnalyticsRange) {
  return postSale<AnalyticsRecords["daily"][]>(user, "/api/analytics/period", { ...scope, ...range, kind: "daily" });
}

export function readHourlySales(user: User, scope: AnalyticsReadScope, businessDate: string) {
  return postSale<AnalyticsRecords["hourly"][]>(user, "/api/analytics/period",
    { ...scope, kind: "hourly", from: businessDate, through: businessDate });
}

export function readProfitPeriod(user: User, scope: AnalyticsReadScope, range: AnalyticsRange) {
  return postSale<{ netSalesPaisa: number; hasSales: boolean; cost: CostReconciliation }>(user, "/api/analytics/period",
    { ...scope, ...range, kind: "profit" });
}

export function readExpenseAnalytics(user: User, scope: AnalyticsReadScope, range: AnalyticsRange, previous: AnalyticsRange | null, categories = false) {
  return postSale<{ total: number; previous: number | null; categories: Partial<Record<ExpenseCategory, number>> }>(
    user, "/api/analytics/expenses", { ...scope, range, previous, categories },
  );
}

export function readSalesTotalsPeriod(user: User, scope: AnalyticsReadScope, range: AnalyticsRange) {
  return wholeMonths(range)
    ? postSale<AnalyticsRecords["monthly"][]>(user, "/api/analytics/period", { ...scope, ...range, kind: "monthly" })
    : readDailySales(user, scope, range);
}

export async function readStaffRanking(scope: AnalyticsReadScope, cursor: CoreCursor | null) {
  const page = await listAnalytics("staff", scope, cursor);
  const { rows: profiles } = await readCoreRecordsById<StaffProfile>(STAFF_PROFILES_COLLECTION, scope.cafeId, page.rows.map(({ staffProfileId }) => staffProfileId));
  const byId = new Map(profiles.map(({ id, displayName }) => [id, displayName]));
  return { ...page, rows: page.rows.flatMap((row) => {
    const name = byId.get(row.staffProfileId);
    return name ? [{ ...row, name }] : [];
  }) };
}

export async function readInventoryRanking(scope: AnalyticsReadScope, cursor: CoreCursor | null, waste: boolean, pageSize?: number) {
  const page = await listAnalytics("inventory", scope, cursor, { sort: waste ? "waste" : undefined, pageSize });
  const { rows: records } = await readCoreRecordsById<InventoryItem>(INVENTORY_ITEMS_COLLECTION, scope.cafeId, page.rows.map(({ inventoryItemId }) => inventoryItemId));
  const byId = new Map(records.map((item) => [item.id, item]));
  return { ...page, rows: page.rows.map((row) => ({ ...row,
    name: byId.get(row.inventoryItemId)?.name ?? "Inventory item unavailable", unit: byId.get(row.inventoryItemId)?.unit,
  })) };
}
