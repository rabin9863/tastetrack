"use client";

import { useId, useState, type ComponentProps } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export function AuthField({ label, error, hint, type, ...props }: ComponentProps<typeof Input> & {
  label: string; error?: string; hint?: string;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const password = type === "password";
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");

  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      <div className="relative">
        <Input {...props} id={id} type={password && visible ? "text" : type}
          className={password ? "pr-16" : undefined}
          aria-invalid={error ? true : undefined} aria-describedby={describedBy || undefined} />
        {password && <Button variant="ghost" size="sm" className="absolute inset-y-1 right-1"
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`} aria-controls={id}
          onClick={() => setVisible((current) => !current)}>{visible ? "Hide" : "Show"}</Button>}
      </div>
      {hint && <p id={`${id}-hint`} className="text-xs text-slate-600">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="text-sm text-red-800">{error}</p>}
    </div>
  );
}
