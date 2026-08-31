import type { InputHTMLAttributes } from "react";
import { cn } from "@/utils/cn";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-md border border-[color:var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] shadow-sm outline-none transition focus:border-red-200 focus:ring-4 focus:ring-red-50 placeholder:text-neutral-400",
        className,
      )}
      {...props}
    />
  );
}
