export const planIds = ["starter", "growth", "pro", "enterprise"] as const;
export type PlanId = (typeof planIds)[number];

export const featureGroups = {
  Operations: {
    dashboard: "Business dashboard",
    pos: "Point of sale",
    orders: "Orders",
    billing: "Bills",
    customers: "Customer records",
    menu: "Menu",
    expenses: "Expenses",
  },
  Analytics: {
    salesAnalytics: "Sales analytics",
    customerAnalytics: "Customer analytics",
    productAnalytics: "Product analytics",
    profitAnalytics: "Profit analytics",
    inventoryAnalytics: "Inventory analytics",
    staffAnalytics: "Staff analytics",
    reviewAnalytics: "Review analytics",
    ambienceAnalytics: "Ambience analytics",
  },
  "Advanced analytics": {
    rfmAnalysis: "RFM analysis",
    menuEngineering: "Menu engineering",
    customerLifetimeValue: "Customer lifetime value",
    advancedInventory: "Advanced inventory",
    forecasting: "Forecasting",
  },
  "Reports and data": {
    reports: "Standard reports",
    historicalImport: "Historical data import",
    advancedReports: "Advanced reports",
  },
} as const;

type FeatureGroups = typeof featureGroups;
export type PlanFeature = {
  [Group in keyof FeatureGroups]: keyof FeatureGroups[Group];
}[keyof FeatureGroups];
export type PlanLimit = "branches" | "staff" | "analyticsHistoryMonths";

export interface SubscriptionPlan {
  id: PlanId;
  name: string;
  description: string;
  monthlyPriceNpr: number | null;
  limits: Readonly<Record<PlanLimit, number | null>>;
  features: readonly PlanFeature[];
  isPublic: boolean;
  status: "active" | "inactive";
}

const starterFeatures: readonly PlanFeature[] = [
  "dashboard", "pos", "orders", "billing", "customers", "menu", "expenses",
  "salesAnalytics", "productAnalytics", "reports",
];
const growthFeatures: readonly PlanFeature[] = [
  ...starterFeatures, "customerAnalytics", "profitAnalytics", "inventoryAnalytics",
  "staffAnalytics", "reviewAnalytics", "historicalImport", "advancedReports",
];
const proFeatures: readonly PlanFeature[] = [
  ...growthFeatures, "ambienceAnalytics", "rfmAnalysis", "menuEngineering", "customerLifetimeValue",
  "advancedInventory", "forecasting",
];

export const plans = {
  starter: {
    id: "starter", name: "Starter",
    description: "For small cafes getting started with digital business insights.",
    monthlyPriceNpr: 1499,
    limits: { branches: 1, staff: 5, analyticsHistoryMonths: 3 },
    features: starterFeatures, isPublic: true, status: "active",
  },
  growth: {
    id: "growth", name: "Growth",
    description: "For growing cafes that need deeper operational and customer insight.",
    monthlyPriceNpr: 2999,
    limits: { branches: 3, staff: 20, analyticsHistoryMonths: 12 },
    features: growthFeatures, isPublic: true, status: "active",
  },
  pro: {
    id: "pro", name: "Pro",
    description: "For established cafes and growing cafe groups.",
    monthlyPriceNpr: 5999,
    limits: { branches: 10, staff: 75, analyticsHistoryMonths: 36 },
    features: proFeatures, isPublic: true, status: "active",
  },
  enterprise: {
    id: "enterprise", name: "Enterprise",
    description: "For cafe chains that need tailored deployment and support.",
    monthlyPriceNpr: null,
    limits: { branches: null, staff: null, analyticsHistoryMonths: null },
    features: proFeatures, isPublic: true, status: "active",
  },
} as const satisfies Record<PlanId, SubscriptionPlan>;

export const publicPlans: readonly SubscriptionPlan[] = planIds
  .map((id) => plans[id])
  .filter((plan) => plan.isPublic && plan.status === "active");

export function hasPlanFeature(plan: SubscriptionPlan | null, feature: PlanFeature) {
  return plan?.features.includes(feature) ?? false;
}

export function getPlanLimit(plan: SubscriptionPlan, limit: PlanLimit) {
  return plan.limits[limit];
}

export function getPlan(id: string | undefined): SubscriptionPlan | null {
  return id && Object.hasOwn(plans, id) ? plans[id as PlanId] : null;
}

export function formatPlanPrice(price: number | null) {
  return price === null ? "Custom Pricing" : `NPR ${price.toLocaleString("en-NP")}`;
}

export const trialDays = 14;
