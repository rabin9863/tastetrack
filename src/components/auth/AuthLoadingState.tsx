import { ChartNoAxesCombined } from "lucide-react";

interface AuthLoadingStateProps {
  message?: string;
}

export function AuthLoadingState({
  message = "Checking your TasteTrack access",
}: AuthLoadingStateProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4">
      <div role="status" aria-busy="true" className="w-full max-w-sm rounded-lg border border-[color:var(--border)] bg-[var(--surface)] p-6 text-center shadow-[var(--shadow-soft)]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">
          <ChartNoAxesCombined className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-5 text-sm font-semibold text-[var(--foreground)]">{message}</p>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-[var(--muted)]">
          <div className="h-full w-1/2 motion-safe:animate-pulse rounded-full bg-[var(--primary)]" />
        </div>
      </div>
    </div>
  );
}
