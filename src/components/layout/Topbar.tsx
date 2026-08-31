import { Bell, Menu, Search } from "lucide-react";
import { ROLE_LABELS } from "@/constants/roles";
import type { UserRole } from "@/types";

interface TopbarProps {
  role: UserRole;
  onMenuClick: () => void;
}

export function Topbar({ role, onMenuClick }: TopbarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[color:var(--border)] bg-white/95 px-4 backdrop-blur lg:px-6">
      <div className="flex items-center gap-3">
        <button
          aria-label="Open navigation"
          className="inline-flex h-10 w-10 items-center justify-center rounded-md text-[var(--muted-foreground)] hover:bg-[var(--muted)] lg:hidden"
          type="button"
          onClick={onMenuClick}
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <div>
          <p className="text-sm font-semibold text-[var(--foreground)]">{ROLE_LABELS[role]}</p>
          <p className="hidden text-xs text-[var(--muted-foreground)] sm:block">
            Analytics-first cafe intelligence
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          aria-label="Search"
          className="hidden h-10 w-10 items-center justify-center rounded-md text-[var(--muted-foreground)] hover:bg-[var(--muted)] sm:inline-flex"
          type="button"
        >
          <Search className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          aria-label="Notifications"
          className="h-10 w-10 rounded-md text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
          type="button"
        >
          <span className="flex h-full w-full items-center justify-center">
            <Bell className="h-5 w-5" aria-hidden="true" />
          </span>
        </button>
      </div>
    </header>
  );
}
