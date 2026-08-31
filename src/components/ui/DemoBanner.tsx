import { MonitorPlay } from "lucide-react";

export function DemoBanner() {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-[var(--warning-soft)] px-4 py-3 text-sm text-amber-900">
      <MonitorPlay className="mt-0.5 h-4 w-4 flex-none" aria-hidden="true" />
      <p>
        <span className="font-semibold">Demo Mode</span> — Sample data is being
        displayed.
      </p>
    </div>
  );
}
