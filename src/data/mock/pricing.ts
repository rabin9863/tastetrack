import { formatPlanPrice, plans, type PlanId } from "@/config/plans";

export interface PricingPlan {
  name: string;
  priceLabel: string;
  period?: string;
  badge?: string;
  positioning: string;
  availableFeatures: string[];
  plannedFeatures?: string[];
  highlighted: boolean;
  cta: string;
  ctaHref: string;
}

const planMarketing: Record<PlanId, Omit<PricingPlan, "name" | "priceLabel">> = {
  starter: {
    period: "/ month",
    positioning: "For small cafes getting started with digital business insights.",
    availableFeatures: [
      `${plans.starter.limits.branches} cafe branch`,
      `Up to ${plans.starter.limits.staff} staff accounts`,
      "Cafe dashboard",
      "POS interface",
      "Order management",
      "Billing interface",
      "Customer records",
      "Menu management",
      "Basic sales analytics",
      "Daily sales overview",
      "Monthly sales overview",
      "Basic product analytics",
      "Basic customer overview",
      "Basic expense tracking",
      `${plans.starter.limits.analyticsHistoryMonths} months analytics history`,
      "Standard reports",
      "Basic data export",
      "Email/support access",
      "Demo and onboarding support",
    ],
    highlighted: false,
    cta: "Start with Starter",
    ctaHref: "/register",
  },
  growth: {
    period: "/ month",
    badge: "Most Popular",
    positioning: "For growing cafes that need deeper operational and customer insight.",
    availableFeatures: [
      "Everything in Starter",
      `Up to ${plans.growth.limits.branches} branches`,
      `Up to ${plans.growth.limits.staff} staff accounts`,
      "Advanced sales analytics",
      "Hourly sales analysis",
      "Day-of-week analysis",
      "Branch comparison",
      "Customer analytics",
      "New vs returning customers",
      "Customer spending analysis",
      "Customer visit frequency",
      "Customer segmentation",
      "Product performance analytics",
      "Menu engineering preview",
      "Inventory analytics",
      "Inventory movement",
      "Sell-through analysis",
      "Expense analytics",
      "Profit analytics",
      "Staff operational analytics",
      "Review analytics",
      "Historical data import support",
      `${plans.growth.limits.analyticsHistoryMonths} months analytics history`,
      "Advanced reports",
      "CSV data export",
      "Priority onboarding",
    ],
    highlighted: true,
    cta: "Choose Growth",
    ctaHref: "/register",
  },
  pro: {
    period: "/ month",
    positioning:
      "For established cafes and growing cafe groups that want advanced business intelligence.",
    availableFeatures: [
      "Everything in Growth",
      "More branches / configurable branch limits",
      "Higher staff limits",
      "Advanced customer segmentation",
      "RFM customer analysis",
      "Customer retention analytics",
      "Customer lifetime-value analytics",
      "Advanced product analytics",
      "Menu profitability analysis",
      "Advanced inventory intelligence",
      "Wastage analytics",
      "Advanced review insights",
      "Review topic/theme analysis",
      "Ambience analytics",
      "Advanced profitability analytics",
      "Data migration assistance",
      "Multi-year analytics history",
      "Custom report views",
      "Advanced Business Insights",
      "Priority support",
    ],
    plannedFeatures: [
      "Stock-out estimation",
      "Scheduled report capability",
      "Predictive sales analytics",
      "Demand forecasting",
    ],
    highlighted: false,
    cta: "Choose Pro",
    ctaHref: "/register",
  },
  enterprise: {
    positioning:
      "For cafe chains and organizations requiring larger-scale deployment and tailored support.",
    availableFeatures: [
      "Custom branch allowance",
      "Custom staff allowance",
      "Centralized multi-branch analytics",
      "Organization-level dashboards",
      "Branch benchmarking",
      "Consolidated sales reporting",
      "Centralized customer analytics",
      "Centralized inventory visibility",
      "Custom data migration planning",
      "Extended analytics history",
      "Role and permission customization",
      "Custom reporting requirements",
      "Advanced support",
      "Onboarding assistance",
      "Future API/integration options",
      "Custom analytics requirements",
    ],
    highlighted: false,
    cta: "Contact Sales",
    ctaHref: "/demo",
  },
};

export const pricingPlans: PricingPlan[] = Object.values(plans)
  .filter((plan) => plan.isPublic)
  .map((plan) => ({
    ...planMarketing[plan.id],
    name: plan.name,
    priceLabel: formatPlanPrice(plan.monthlyPriceNpr),
  }));

export const pricingDisclaimer =
  "Plan features and limits may evolve as TasteTrack moves through development and pilot testing.";

export const featureEnforcementNote =
  "Plan access is applied in the cafe workspace. Operational features remain planned.";
