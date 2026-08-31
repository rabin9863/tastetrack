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

export const pricingPlans: PricingPlan[] = [
  {
    name: "Starter",
    priceLabel: "NPR 1,499",
    period: "/ month",
    positioning: "For small cafes getting started with digital business insights.",
    availableFeatures: [
      "1 cafe branch",
      "Up to 5 staff accounts",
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
      "3 months analytics history",
      "Standard reports",
      "Basic data export",
      "Email/support access",
      "Demo and onboarding support",
    ],
    highlighted: false,
    cta: "Start with Starter",
    ctaHref: "/register",
  },
  {
    name: "Growth",
    priceLabel: "NPR 2,999",
    period: "/ month",
    badge: "Most Popular",
    positioning: "For growing cafes that need deeper operational and customer insight.",
    availableFeatures: [
      "Everything in Starter",
      "Up to 3 branches",
      "Up to 20 staff accounts",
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
      "12 months analytics history",
      "Advanced reports",
      "CSV data export",
      "Priority onboarding",
    ],
    highlighted: true,
    cta: "Choose Growth",
    ctaHref: "/register",
  },
  {
    name: "Pro",
    priceLabel: "NPR 5,999",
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
  {
    name: "Enterprise",
    priceLabel: "Custom Pricing",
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
];

export const pricingDisclaimer =
  "Plan features and limits may evolve as TasteTrack moves through development and pilot testing.";

export const featureEnforcementNote =
  "Production feature enforcement will be implemented in a later milestone.";
