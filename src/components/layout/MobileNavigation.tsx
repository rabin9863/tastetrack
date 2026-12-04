import { ChartNoAxesCombined, X } from "lucide-react";
import { NavigationList } from "@/components/navigation/NavigationList";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { ROLE_LABELS } from "@/constants/roles";
import type { UserRole } from "@/types";

interface MobileNavigationProps {
  role: UserRole;
  open: boolean;
  onClose: () => void;
  demo?: boolean;
}

export function MobileNavigation({ role, open, onClose, demo }: MobileNavigationProps) {
  const workspace = useCafeWorkspace();
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-40 lg:hidden">
      <button
        aria-label="Close navigation backdrop"
        className="absolute inset-0 bg-black/40"
        type="button"
        onClick={onClose}
      />
      <aside className="relative flex h-full w-80 max-w-[86vw] flex-col bg-[var(--surface)] shadow-2xl">
        <div className="flex h-16 items-center justify-between border-b border-[color:var(--border)] px-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--primary)] text-white">
              <ChartNoAxesCombined className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[var(--foreground)]">TasteTrack</p>
              <p className="text-xs text-[var(--muted-foreground)]">{ROLE_LABELS[role]}</p>
            </div>
          </div>
          <button
            aria-label="Close navigation"
            className="flex h-10 w-10 items-center justify-center rounded-md text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
            type="button"
            onClick={onClose}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {workspace && (
          <div className="mx-4 mt-3 rounded-xl bg-slate-50 p-3">
            <p className="truncate text-sm font-semibold">{workspace.activeCafe.name}</p>
            <p className="truncate text-xs text-slate-600">{workspace.activeBranch?.name ?? "No assigned branch"}</p>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-5">
          <NavigationList role={role} onNavigate={onClose} demo={demo} />
        </div>
      </aside>
    </div>
  );
}
