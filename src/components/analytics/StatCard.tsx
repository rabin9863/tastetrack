import type { LucideIcon } from "lucide-react";
import { Activity } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";

interface StatCardProps {
  label: string;
  value: string;
  helper?: string;
  icon?: LucideIcon;
}

export function StatCard({ label, value, helper, icon: Icon = Activity }: StatCardProps) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-sm font-medium text-[var(--muted-foreground)]">{label}</p>
            <p className="text-2xl font-semibold text-[var(--foreground)]">{value}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
        {helper ? (
          <p className="mt-4 text-sm leading-6 text-[var(--muted-foreground)]">{helper}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
