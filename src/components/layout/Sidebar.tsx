import { ChartNoAxesCombined, MapPin } from "lucide-react";
import { NavigationList } from "@/components/navigation/NavigationList";
import { Avatar } from "@/components/ui/Avatar";
import { StatusBadge } from "@/components/ui/SubscriptionDetails";
import { ROLE_LABELS } from "@/constants/roles";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import type { UserRole } from "@/types";

export function Sidebar({ role, demo }: { role: UserRole; demo?: boolean }) {
  const { profile, user } = useAuth();
  const workspace = useCafeWorkspace();
  const name = demo ? ROLE_LABELS[role] : profile?.displayName || user?.email || ROLE_LABELS[role];

  return (
    <aside className="sticky top-0 hidden h-dvh w-[16rem] shrink-0 flex-col border-r border-slate-200 bg-white lg:flex xl:w-[17rem]">
      <div className="flex h-16 shrink-0 items-center gap-3 px-5">
        <div className="grid size-9 place-items-center rounded-xl bg-red-700 text-white"><ChartNoAxesCombined className="size-5" aria-hidden="true" /></div>
        <p className="text-lg font-bold tracking-tight text-slate-950">TasteTrack</p>
      </div>
      {workspace && (
        <div className="mx-4 mt-2 flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50 p-3">
          <MapPin className="size-4 shrink-0 text-red-700" aria-hidden="true" />
          <div className="min-w-0"><p className="truncate text-sm font-semibold">{workspace.activeCafe.name}</p>
            <p className="truncate text-xs text-slate-600">{workspace.activeBranch?.name ?? "No assigned branch"}</p></div>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-5">
        <NavigationList role={role} demo={demo} />
      </div>
      <div className="space-y-3 border-t border-slate-100 px-4 py-4">
        {role === "cafe_owner" && workspace?.plan && (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
            <span className="font-semibold">{workspace.plan.name} plan</span>
            <StatusBadge status={workspace.subscription?.status} />
          </div>
        )}
        <div className="flex items-center gap-2.5 px-1">
          <Avatar name={name} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-950">{name}</p>
            <p className="text-xs text-slate-600">{ROLE_LABELS[role]}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
