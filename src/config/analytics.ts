import type { Permission } from "@/config/roles";
import type { PlanFeature } from "@/config/plans";

export const analyticsCollections = {
  daily: "analyticsDaily",
  monthly: "analyticsMonthly",
  hourly: "analyticsHourly",
  products: "analyticsProducts",
  customers: "analyticsCustomers",
  staff: "analyticsStaff",
  inventory: "analyticsInventory",
  profit: "analyticsProfit",
} as const;

export type AnalyticsKind = keyof typeof analyticsCollections;
export const ANALYTICS_EVENTS = "analyticsEvents";
export const advancedAnalyticsFeatures = { rfm: "rfmAnalysis", menu: "menuEngineering" } as const satisfies Record<string, PlanFeature>;
export const ANALYTICS_PRODUCT_DAYS = "analyticsProductDays";

// Firestore rules enforce the same mapping for direct, tenant-scoped reads.
export const analyticsFeatures = {
  daily: "salesAnalytics",
  monthly: "salesAnalytics",
  hourly: "salesAnalytics",
  products: "productAnalytics",
  customers: "customerAnalytics",
  staff: "staffAnalytics",
  inventory: "inventoryAnalytics",
  profit: "profitAnalytics",
} as const satisfies Record<AnalyticsKind, PlanFeature>;

export const analyticsPermissions = {
  daily: "analytics:sales:view",
  monthly: "analytics:sales:view",
  hourly: "analytics:sales:view",
  products: "analytics:products:view",
  customers: "analytics:customers:view",
  staff: "analytics:staff:view",
  inventory: "analytics:inventory:view",
  profit: "analytics:profit:view",
} as const satisfies Record<AnalyticsKind, Permission>;
