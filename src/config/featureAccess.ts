import type { PlanFeature } from "@/config/plans";

const routeFeatures: Readonly<Record<string, PlanFeature>> = {
  "/dashboard": "dashboard",
  "/business-insights": "salesAnalytics",
  "/tables": "pos",
  "/takeaway": "pos",
  "/pos": "pos",
  "/orders": "orders",
  "/bills": "billing",
  "/customers": "customers",
  "/menu": "menu",
  "/expenses": "expenses",
  "/inventory": "inventoryAnalytics",
  "/analytics/sales": "salesAnalytics",
  "/analytics/customers": "customerAnalytics",
  "/analytics/products": "productAnalytics",
  "/analytics/profit": "profitAnalytics",
  "/analytics/inventory": "inventoryAnalytics",
  "/analytics/staff": "staffAnalytics",
  "/analytics/reviews": "reviewAnalytics",
  "/analytics/ambience": "ambienceAnalytics",
  "/analytics/forecasting": "forecasting",
  "/data-import": "historicalImport",
  "/reports": "reports",
};

export function getRouteFeature(path: string) {
  return routeFeatures[path] ?? routeFeatures[`/${path.split("/")[1]}`];
}
