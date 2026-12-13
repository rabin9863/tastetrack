import { featureGroups, formatAnalyticsHistoryLimit, formatPlanPrice, publicPlans } from "@/config/plans";

const featureLabels = { ...featureGroups.Operations, ...featureGroups.Analytics,
  ...featureGroups["Advanced analytics"], ...featureGroups["Historical data"] };

export const pricingPlans = publicPlans.map((plan, index) => {
  const previous = publicPlans[index - 1];
  const inherited = previous?.features.every((feature) => plan.features.includes(feature));
  return {
    name: plan.name,
    priceLabel: formatPlanPrice(plan.monthlyPriceNpr),
    period: plan.monthlyPriceNpr === null ? undefined : "/ month",
    positioning: plan.description,
    availableFeatures: [
      ...(inherited ? [`Everything in ${previous.name}`] : []),
      ...plan.features.filter((feature) => !inherited || !previous.features.includes(feature)).map((feature) => featureLabels[feature]),
      formatAnalyticsHistoryLimit(plan.limits.analyticsHistoryMonths),
    ],
    highlighted: plan.id === "growth",
    cta: plan.id === "enterprise" ? null : `Choose ${plan.name}`,
  };
});

export type PricingPlan = (typeof pricingPlans)[number];
