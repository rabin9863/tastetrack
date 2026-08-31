import { CalendarDays, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface AnalyticsFiltersProps {
  periods?: string[];
  branchLabel?: string;
}

export function AnalyticsFilters({
  periods = ["Today", "7 Days", "30 Days", "Custom"],
  branchLabel = "All Branches",
}: AnalyticsFiltersProps) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-[color:var(--border)] bg-[var(--surface)] p-3 shadow-sm lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap gap-2">
        {periods.map((period, index) => (
          <Button
            key={period}
            size="sm"
            variant={index === 0 ? "primary" : "ghost"}
          >
            {period}
          </Button>
        ))}
      </div>
      <button
        className="inline-flex h-10 items-center justify-between gap-3 rounded-md border border-[color:var(--border)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--foreground)]"
        type="button"
      >
        <span className="inline-flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          {branchLabel}
        </span>
        <ChevronDown className="h-4 w-4 text-[var(--muted-foreground)]" aria-hidden="true" />
      </button>
    </div>
  );
}
