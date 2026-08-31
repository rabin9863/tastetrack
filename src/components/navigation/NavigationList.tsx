"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getNavigationForRole } from "@/config/navigation";
import type { UserRole } from "@/types";
import { cn } from "@/utils/cn";

interface NavigationListProps {
  role: UserRole;
  onNavigate?: () => void;
}

function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function NavigationList({ role, onNavigate }: NavigationListProps) {
  const pathname = usePathname();
  const sections = getNavigationForRole(role);

  return (
    <nav className="space-y-7">
      {sections.map((section) => (
        <section key={section.title} className="space-y-2">
          <p className="px-3 text-xs font-semibold uppercase tracking-normal text-neutral-400">
            {section.title}
          </p>
          <div className="space-y-1">
            {section.items.map((item) => {
              const active = isActivePath(pathname, item.href);
              return (
                <Link
                  className={cn(
                    "flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-[var(--foreground)] text-white"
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
