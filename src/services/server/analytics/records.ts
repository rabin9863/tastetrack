import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
import { ANALYTICS_EVENTS, ANALYTICS_PRODUCT_DAYS, analyticsCollections, type AnalyticsKind } from "@/config/analytics";
import type { AnalyticsScope } from "@/types/analytics";
import { nepalBusinessPeriod } from "@/utils/nepalDate";

function key(...parts: (string | null)[]) {
  return parts.map((part) => part == null ? "-" : `${part.length}:${part}`).join("|");
}

export function aggregateDocument(db: Firestore, kind: AnalyticsKind, scope: AnalyticsScope, ...dimension: string[]) {
  return db.collection(analyticsCollections[kind]).doc(key(scope.cafeId, scope.branchId, ...dimension));
}

export function productDayDocument(db: Firestore, scope: AnalyticsScope, businessDate: string, menuItemId: string) {
  return db.collection(ANALYTICS_PRODUCT_DAYS).doc(key(scope.cafeId, scope.branchId, businessDate, menuItemId));
}

export function analyticsEvent(db: Firestore, cafeId: string, kind: "checkout" | "expense" | "import", eventId: string) {
  return db.collection(ANALYTICS_EVENTS).doc(key(cafeId, kind, eventId));
}

export function increments(values: Record<string, number>) {
  return Object.fromEntries(Object.entries(values).map(([name, value]) => [name, FieldValue.increment(value)]));
}

export function eventTimeBounds(timestamp: Timestamp, first: unknown, last: unknown) {
  return {
    first: first instanceof Timestamp && first.toMillis() < timestamp.toMillis() ? first : timestamp,
    last: last instanceof Timestamp && last.toMillis() > timestamp.toMillis() ? last : timestamp,
  };
}

export function profitPeriods(date: Date) {
  const { businessDate, businessMonth } = nepalBusinessPeriod(date);
  return [
    { periodType: "daily", periodKey: businessDate },
    { periodType: "monthly", periodKey: businessMonth },
  ] as const;
}

export const zeroProfitMetrics = {
  revenuePaisa: 0,
  estimatedFoodCostPaisa: 0,
  estimatedGrossProfitPaisa: 0,
  unknownCostUnits: 0,
  totalExpensePaisa: 0,
  estimatedOperatingResultPaisa: 0,
};
