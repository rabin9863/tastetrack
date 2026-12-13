import Link from "next/link";
import { buttonStyles } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { PlanFeatureList } from "@/components/pricing/PlanFeatureList";
import type { PricingPlan } from "@/data/mock/pricing";
import { cn } from "@/utils/cn";

interface PricingCardProps {
  plan: PricingPlan;
}

export function PricingCard({ plan }: PricingCardProps) {
  return (
    <Card
      className={cn(
        "flex h-full flex-col",
        plan.highlighted && "border-red-200 shadow-[var(--shadow-soft)]",
      )}
    >
      <CardHeader>
        <div className="flex min-h-7 items-center justify-between gap-3">
          <CardTitle>{plan.name}</CardTitle>
        </div>
        <div className="pt-4">
          <span className="text-3xl font-semibold text-[var(--foreground)]">
            {plan.priceLabel}
          </span>
          {plan.period ? (
            <span className="text-sm text-[var(--muted-foreground)]"> {plan.period}</span>
          ) : null}
        </div>
        <CardDescription>{plan.positioning}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-6">
        <PlanFeatureList available={plan.availableFeatures} />
        {plan.cta && <Link
          className={buttonStyles({
            className: "mt-auto w-full",
            variant: plan.highlighted ? "primary" : "outline",
          })}
          href="/register"
        >
          {plan.cta}
        </Link>}
      </CardContent>
    </Card>
  );
}
