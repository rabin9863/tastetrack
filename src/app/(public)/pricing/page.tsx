import { PageHeader } from "@/components/ui/PageHeader";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PricingCard } from "@/components/pricing/PricingCard";
import { pricingPlans } from "@/data/mock/pricing";

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[var(--background)]">
      <PublicHeader />
      <main className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        <PageHeader
          description="Compare the features available on each TasteTrack plan."
          eyebrow="Pricing"
          title="Plans for cafes at different stages."
        />
        <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-4">
          {pricingPlans.map((plan) => (
            <PricingCard key={plan.name} plan={plan} />
          ))}
        </div>
      </main>
    </div>
  );
}
