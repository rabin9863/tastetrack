import { Badge } from "@/components/ui/Badge";

interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
}

export function SectionHeader({ eyebrow, title, description }: SectionHeaderProps) {
  return (
    <div className="max-w-3xl space-y-3">
      {eyebrow ? <Badge variant="info">{eyebrow}</Badge> : null}
      <div className="space-y-2">
        <h2 className="text-2xl font-semibold tracking-normal text-[var(--foreground)] sm:text-3xl">
          {title}
        </h2>
        {description ? (
          <p className="text-sm leading-6 text-[var(--muted-foreground)] sm:text-base">
            {description}
          </p>
        ) : null}
      </div>
    </div>
  );
}
