import { CreditCard, Settings, Store, Users } from "lucide-react";
import { BreakdownList } from "@/components/analytics/BreakdownList";
import { DataTable } from "@/components/analytics/DataTable";
import { StatCard } from "@/components/analytics/StatCard";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";
import { pricingPlans } from "@/data/mock/pricing";
import {
  currentPlan,
  currentSubscription,
  subscriptionUsage,
} from "@/data/mock/subscription";

export default function SubscriptionPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Demo subscription workspace for current plan, usage, feature access and plan comparison."
        eyebrow="Cafe Subscription"
        title="Subscription"
      />
      <DemoBanner />
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          helper="Current demo plan"
          icon={CreditCard}
          label="Current Plan"
          value={currentSubscription.planName}
        />
        <StatCard
          helper="Payment processing is not implemented"
          icon={Settings}
          label="Status"
          value={currentSubscription.status}
        />
        <StatCard
          helper="Centralized mock plan configuration"
          icon={CreditCard}
          label="Monthly Cost"
          value={currentSubscription.monthlyCost}
        />
        <StatCard
          helper="Feature limits are planned"
          icon={Store}
          label="Branches Used"
          value={currentSubscription.branchesUsed}
        />
      </section>
      <section className="grid gap-5 xl:grid-cols-[0.75fr_1.25fr]">
        <Card>
          <CardHeader>
            <CardTitle>Available Features</CardTitle>
            <CardDescription>
              Production feature enforcement will be implemented later.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Badge variant="info">{currentPlan.name}</Badge>
            <ul className="grid gap-2 text-sm leading-6 text-[var(--muted-foreground)]">
              {currentPlan.availableFeatures.slice(0, 10).map((feature) => (
                <li className="flex items-start gap-2" key={feature}>
                  <Users className="mt-1 h-3.5 w-3.5 flex-none text-[var(--primary)]" />
                  {feature}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <BreakdownList
          description="Demo usage against the current Growth plan."
          items={subscriptionUsage}
          title="Plan Usage"
        />
      </section>
      <DataTable
        columns={["Plan", "Monthly Cost", "Best For", "Status"]}
        description="Plan comparison is based on centralized mock pricing configuration."
        rows={pricingPlans.map((plan) => [
          plan.name,
          `${plan.priceLabel}${plan.period ? ` ${plan.period}` : ""}`,
          plan.positioning,
          plan.name === currentPlan.name ? "Current" : "Available",
        ])}
        title="Plan Comparison"
      />
    </div>
  );
}
