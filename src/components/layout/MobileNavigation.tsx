import { ChartNoAxesCombined, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { NavigationList } from "@/components/navigation/NavigationList";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { ROLE_LABELS } from "@/constants/roles";
import type { UserRole } from "@/types";

interface MobileNavigationProps {
  id: string;
  role: UserRole;
  open: boolean;
  onClose: () => void;
  demo?: boolean;
}

export function MobileNavigation({ id, role, open, onClose, demo }: MobileNavigationProps) {
  const workspace = useCafeWorkspace();
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => { if (desktop.matches) onClose(); };
    if (desktop.matches) {
      closeOnDesktop();
      return;
    }
    element.showModal();
    closeButton.current?.focus();
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
      element.close();
    };
  }, [onClose, open]);

  return (
    <dialog id={id} ref={dialog} aria-label="Workspace navigation"
      className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-80 max-w-[86vw] overflow-hidden bg-[var(--surface)] shadow-2xl backdrop:bg-black/40"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const first = closeButton.current;
        const links = event.currentTarget.querySelectorAll<HTMLAnchorElement>("nav a[href]");
        const last = links[links.length - 1] ?? first;
        const target = event.shiftKey && document.activeElement === first ? last
          : !event.shiftKey && document.activeElement === last ? first : null;
        if (target) {
          event.preventDefault();
          target.focus();
        }
      }}>
      <div className="flex h-full flex-col">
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
            ref={closeButton}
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
      </div>
    </dialog>
  );
}
