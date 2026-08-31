import { pricingPlans } from "@/data/mock/pricing";

export const currentSubscription = {
  planName: "Growth",
  status: "Demo Active",
  monthlyCost: "NPR 2,999 / month",
  branchesUsed: "2 of 3",
  staffUsed: "12 of 20",
  renewalDate: "Under development",
};

export const currentPlan = pricingPlans.find((plan) => plan.name === "Growth") ?? pricingPlans[1];

export const subscriptionUsage = [
  { label: "Branches Used", value: "2 of 3", percentage: 67 },
  { label: "Staff Used", value: "12 of 20", percentage: 60 },
  { label: "Analytics History", value: "12 months", percentage: 100 },
];
