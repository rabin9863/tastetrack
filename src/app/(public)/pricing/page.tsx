import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PricingCard } from "@/components/pricing/PricingCard";
import {
  featureEnforcementNote,
  pricingDisclaimer,
  pricingPlans,
} from "@/data/mock/pricing";

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[var(--background)]">
      <PublicHeader />
      <main className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        <PageHeader
          description="Monthly subscription plans prepared for Nepalese cafes. Values are centralized so plan configuration can evolve during pilot testing."
          eyebrow="Pricing"
          title="Plans for cafes at different stages."
        />
        <div className="flex flex-wrap gap-2">
          <Badge variant="neutral">{featureEnforcementNote}</Badge>
          <Badge variant="neutral">Annual billing can be added later when configured.</Badge>
        </div>
        <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-4">
          {pricingPlans.map((plan) => (
            <PricingCard key={plan.name} plan={plan} />
          ))}
        </div>
        <p className="rounded-lg border border-[color:var(--border)] bg-[var(--surface)] px-4 py-3 text-sm leading-6 text-[var(--muted-foreground)]">
          {pricingDisclaimer}
        </p>
      </main>
    </div>
  );
}
