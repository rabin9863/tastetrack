import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";

interface BreakdownItem {
  label: string;
  value: string;
  percentage: number;
}

interface BreakdownListProps {
  title: string;
  description?: string;
  items: BreakdownItem[];
}

export function BreakdownList({ title, description, items }: BreakdownListProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="space-y-4">
        {items.map((item) => (
          <div className="space-y-2" key={item.label}>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="font-medium text-[var(--foreground)]">{item.label}</span>
              <span className="text-[var(--muted-foreground)]">{item.value}</span>
            </div>
            <div className="h-2 rounded-full bg-[var(--muted)]">
              <div
                className="h-full rounded-full bg-[var(--primary)]"
                style={{ width: `${item.percentage}%` }}
              />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
