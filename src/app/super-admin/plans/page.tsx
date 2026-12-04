import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { featureGroups, formatPlanPrice, publicPlans } from "@/config/plans";

const featureLabels = Object.assign({}, ...Object.values(featureGroups)) as Record<string, string>;

export default function SuperAdminPlansPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Pricing and access configured for each subscription plan."
        eyebrow="Super Admin"
        title="Plans"
      />
      <section className="grid gap-5 lg:grid-cols-2 xl:grid-cols-4">
        {publicPlans.map((plan) => (
          <Card key={plan.id}>
            <CardHeader>
              <CardTitle>{plan.name}</CardTitle>
              <CardDescription>{formatPlanPrice(plan.monthlyPriceNpr)}{plan.monthlyPriceNpr != null && " per month"}</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {plan.features.map((feature) => <li key={feature}>{featureLabels[feature]}</li>)}
              </ul>
            </CardContent>
          </Card>
        ))}
      </section>
    </div>
  );
}
