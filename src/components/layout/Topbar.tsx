"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronDown, LogOut, Menu } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { isCafeRole } from "@/config/roles";
import { getNavigationForRole } from "@/config/navigation";
import { ROLE_LABELS } from "@/constants/roles";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import type { UserRole } from "@/types";

interface TopbarProps {
  role: UserRole;
  onMenuClick: () => void;
  mobileNavId: string;
  mobileNavOpen: boolean;
  onSignOut?: () => void;
  demo?: boolean;
}

export function Topbar({ role, onMenuClick, mobileNavId, mobileNavOpen, onSignOut, demo }: TopbarProps) {
  const pathname = usePathname();
  const { profile, user, memberships, selectCafe } = useAuth();
  const workspace = useCafeWorkspace();
  const name = demo ? ROLE_LABELS[role] : profile?.displayName || user?.email || ROLE_LABELS[role];
  const items = getNavigationForRole(role).flatMap((section) => section.items);
  const title = items.find((item) => item.href === pathname)?.title
    ?? items.filter((item) => pathname.startsWith(`${item.href}/`)).sort((a, b) => b.href.length - a.href.length)[0]?.title
    ?? ROLE_LABELS[role];
  const branches = workspace?.branches.filter((branch) => branch.status === "active") ?? [];
  const cafes = memberships.filter((membership) => membership.status === "active" && isCafeRole(membership.role));

  return (
    <header className="sticky top-0 z-20 flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-4 py-2 backdrop-blur lg:px-7">
      <div className="flex min-w-0 items-center gap-3">
        <button aria-label="Open navigation" aria-haspopup="dialog" aria-controls={mobileNavId} aria-expanded={mobileNavOpen}
          className="grid size-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden" type="button"
          onClick={(event) => { event.currentTarget.focus(); onMenuClick(); }}>
          <Menu className="size-5" aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <p className="truncate text-xs text-slate-500">{workspace?.activeCafe.name ?? ROLE_LABELS[role]}</p>
          <p className="truncate text-sm font-semibold text-slate-950">{title}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 sm:gap-3">
        {workspace && cafes.length > 1 && (
          <select aria-label="Cafe workspace" value={workspace.activeCafe.id} onChange={(event) => selectCafe(event.target.value)} className="max-w-36 rounded-lg border border-slate-200 px-2 py-2 text-xs">
            {cafes.map((membership, index) => (
              <option key={membership.id} value={membership.cafeId}>{workspace.activeCafe.id === membership.cafeId ? workspace.activeCafe.name : `Cafe workspace ${index + 1}`}</option>
            ))}
          </select>
        )}
        {workspace && branches.length > 1 ? (
          <select aria-label="Active branch" value={workspace.activeBranch?.id ?? ""} onChange={(event) => workspace.selectBranch(event.target.value)} className="max-w-32 rounded-lg border border-slate-200 px-2 py-2 text-xs">
            {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select>
        ) : workspace?.activeBranch && <span className="hidden rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 sm:inline">{workspace.activeBranch.name}</span>}
        <details className="relative">
          <summary aria-label="Notifications" className="grid size-9 cursor-pointer list-none place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
            <Bell className="size-4" aria-hidden="true" />
          </summary>
          <div className="absolute right-0 z-10 mt-2 w-48 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-lg">No notifications yet.</div>
        </details>
        <details className="relative">
          <summary aria-label="Profile menu" className="flex cursor-pointer list-none items-center gap-2 rounded-full p-1 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
            <Avatar name={name} />
            <ChevronDown className="mr-1 hidden size-3.5 text-slate-500 sm:block" aria-hidden="true" />
          </summary>
          <div className="absolute right-0 z-10 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
            <p className="truncate text-sm font-semibold">{name}</p>
            {!demo && user?.email && <p className="truncate text-xs text-slate-600">{user.email}</p>}
            {!demo && user && role !== "super_admin" && <Link href="/staff-access"
              className="mt-2 block rounded-md px-2 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Staff invitations</Link>}
            {onSignOut && <button type="button" onClick={onSignOut} className="mt-2 flex w-full items-center gap-2 rounded-md py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50">
              <LogOut className="ml-2 size-4" aria-hidden="true" /> Sign out
            </button>}
          </div>
        </details>
      </div>
    </header>
  );
}
