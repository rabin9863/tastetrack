import type { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

type BadgeVariant = "neutral" | "success" | "warning" | "info";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const badgeStyles: Record<BadgeVariant, string> = {
  neutral: "border-[color:var(--border)] bg-[var(--muted)] text-[var(--muted-foreground)]",
  success: "border-green-200 bg-[var(--success-soft)] text-[var(--success)]",
  warning: "border-amber-200 bg-[var(--warning-soft)] text-[var(--warning)]",
  info: "border-red-100 bg-[var(--primary-soft)] text-[var(--primary-hover)]",
};

export function Badge({ className, variant = "neutral", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-1 text-xs font-medium",
        badgeStyles[variant],
        className,
      )}
      {...props}
    />
  );
}
