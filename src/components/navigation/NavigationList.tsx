"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getRouteFeature } from "@/config/featureAccess";
import { hasPlanFeature } from "@/config/plans";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { getNavigationForRole } from "@/config/navigation";
import type { UserRole } from "@/types";
import { cn } from "@/utils/cn";

interface NavigationListProps {
  role: UserRole;
  onNavigate?: () => void;
}

function isActivePath(pathname: string, href: string) {
  return pathname === href || (!["/super-admin", "/customer"].includes(href) && pathname.startsWith(`${href}/`));
}

export function NavigationList({ role, onNavigate }: NavigationListProps) {
  const pathname = usePathname();
  const workspace = useCafeWorkspace();
  const sections = getNavigationForRole(role).map((section) => ({
    ...section,
    items: section.items.filter((item) => {
      const feature = getRouteFeature(item.href);
      return role !== "cafe_staff" || !workspace?.plan || !feature || hasPlanFeature(workspace.plan, feature);
    }),
  })).filter((section) => section.items.length > 0);

  return (
    <nav className="space-y-5" aria-label="Workspace navigation">
      {sections.map((section) => (
        <section key={section.title} className="space-y-2">
          <p className="px-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
            {section.title}
          </p>
          <div className="space-y-1">
            {section.items.map((item) => {
              const active = isActivePath(pathname, item.href);
              return (
                <Link
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-9 items-center gap-2.5 rounded-lg border-l-2 border-transparent px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "border-l-red-600 bg-red-50 text-red-800"
                      : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]",
                  )}
                  href={item.href}
                  key={item.href}
                  onClick={onNavigate}
                >
                  <item.icon className="h-4 w-4 flex-none" aria-hidden="true" />
                  <span className="truncate">{item.title}</span>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </nav>
  );
}
