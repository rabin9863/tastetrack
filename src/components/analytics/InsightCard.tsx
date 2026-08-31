import { Lightbulb } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";

interface InsightCardProps {
  title: string;
  description: string;
}

export function InsightCard({ title, description }: InsightCardProps) {
  return (
    <Card className="border-red-100 bg-[var(--primary-soft)]/50">
      <CardContent className="p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-white text-[var(--primary)]">
            <Lightbulb className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-[var(--foreground)]">{title}</h3>
            <p className="text-sm leading-6 text-[var(--muted-foreground)]">{description}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
