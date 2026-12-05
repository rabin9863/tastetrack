import type { User } from "firebase/auth";
import { INVENTORY_ITEMS_COLLECTION, STAFF_PROFILES_COLLECTION } from "@/constants/firestore";
import { listAnalytics, type AnalyticsReadScope } from "@/services/analytics";
import { readCoreRecordsById, type CoreCursor, type CorePage } from "@/services/coreFirestore";
import type { AnalyticsRecords } from "@/types/analytics";
import { postSale } from "@/services/sales";
import type { ExpenseCategory, InventoryItem, StaffProfile } from "@/types/coreDomain";
import { type AnalyticsRange, wholeMonths } from "@/utils/analyticsView";

type PeriodKind = "daily" | "monthly" | "hourly" | "profit";

export async function readAnalyticsPeriod<K extends PeriodKind>(
  kind: K, scope: AnalyticsReadScope, from: string, through: string, periodType?: "daily" | "monthly",
) {
  const rows: AnalyticsRecords[K][] = [];
  let cursor: CoreCursor | null = null;
  do {
    const page: CorePage<AnalyticsRecords[K]> = await listAnalytics(kind, scope, cursor, { from, through, periodType });
    rows.push(...page.rows);
    cursor = page.next;
  } while (cursor);
  return rows;
}

export function readDailySales(scope: AnalyticsReadScope, range: AnalyticsRange) {
  return readAnalyticsPeriod("daily", scope, range.from, range.through);
}

export function readHourlySales(scope: AnalyticsReadScope, businessDate: string) {
  return readAnalyticsPeriod("hourly", scope, `${businessDate}T00`, `${businessDate}T23`);
}

export function readProfitPeriod(scope: AnalyticsReadScope, range: AnalyticsRange) {
  return wholeMonths(range)
    ? readAnalyticsPeriod("profit", scope, range.from.slice(0, 7), range.through.slice(0, 7), "monthly")
    : readAnalyticsPeriod("profit", scope, range.from, range.through, "daily");
}

export function readExpenseAnalytics(user: User, scope: AnalyticsReadScope, range: AnalyticsRange, previous: AnalyticsRange | null, categories = false) {
  return postSale<{ total: number; previous: number | null; categories: Partial<Record<ExpenseCategory, number>> }>(
    user, "/api/analytics/expenses", { ...scope, range, previous, categories },
  );
}

export function readSalesTotalsPeriod(scope: AnalyticsReadScope, range: AnalyticsRange) {
  return wholeMonths(range)
    ? readAnalyticsPeriod("monthly", scope, range.from.slice(0, 7), range.through.slice(0, 7))
    : readDailySales(scope, range);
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
