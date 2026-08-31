import { ChartNoAxesCombined } from "lucide-react";
import { ROLE_LABELS } from "@/constants/roles";
import { NavigationList } from "@/components/navigation/NavigationList";
import type { UserRole } from "@/types";

interface SidebarProps {
  role: UserRole;
}

export function Sidebar({ role }: SidebarProps) {
  return (
    <aside className="hidden w-72 shrink-0 border-r border-[color:var(--border)] bg-[var(--surface)] lg:flex lg:flex-col">
      <div className="flex h-16 items-center gap-3 border-b border-[color:var(--border)] px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--primary)] text-white">
          <ChartNoAxesCombined className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <p className="text-sm font-semibold text-[var(--foreground)]">TasteTrack</p>
          <p className="text-xs text-[var(--muted-foreground)]">{ROLE_LABELS[role]}</p>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-5">
        <NavigationList role={role} />
      </div>
    </aside>
  );
}
