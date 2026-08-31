import { Check, Clock3 } from "lucide-react";

interface PlanFeatureListProps {
  available: string[];
  planned?: string[];
}

export function PlanFeatureList({ available, planned = [] }: PlanFeatureListProps) {
  return (
    <div className="space-y-5">
      <div className="space-y-3">
        {available.map((feature) => (
          <div className="flex items-start gap-2 text-sm leading-6" key={feature}>
            <Check className="mt-1 h-4 w-4 flex-none text-[var(--success)]" aria-hidden="true" />
            <span className="text-[var(--foreground)]">{feature}</span>
          </div>
        ))}
      </div>
      {planned.length ? (
        <div className="space-y-3 border-t border-[color:var(--border)] pt-4">
          <p className="text-xs font-semibold uppercase tracking-normal text-[var(--muted-foreground)]">
            Planned advanced feature
          </p>
          {planned.map((feature) => (
            <div className="flex items-start gap-2 text-sm leading-6" key={feature}>
              <Clock3
                className="mt-1 h-4 w-4 flex-none text-[var(--warning)]"
                aria-hidden="true"
              />
              <span className="text-[var(--muted-foreground)]">{feature}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
