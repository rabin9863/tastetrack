import { PageHeader } from "@/components/ui/PageHeader";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PricingCard } from "@/components/pricing/PricingCard";
import { featureEnforcementNote, pricingPlans } from "@/data/mock/pricing";

export default function SuperAdminPlansPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Centralized plan configuration preview for Starter, Growth, Pro and Enterprise."
        eyebrow="Super Admin"
        title="Plans"
      />
      <DemoBanner />
      <p className="rounded-lg border border-[color:var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--muted-foreground)]">
        {featureEnforcementNote}
      </p>
      <section className="grid gap-5 lg:grid-cols-2 xl:grid-cols-4">
        {pricingPlans.map((plan) => (
          <PricingCard key={plan.name} plan={plan} />
        ))}
      </section>
    </div>
  );
}
