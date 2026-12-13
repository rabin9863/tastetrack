"use client";

import { useCallback, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { MobileNavigation } from "@/components/layout/MobileNavigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { useAuth } from "@/providers/AuthProvider";
import type { UserRole } from "@/types";

interface DashboardShellProps {
  role: UserRole;
  children: React.ReactNode;
  demo?: boolean;
}

export function DashboardShell({ role, children, demo = false }: DashboardShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const mobileNavId = useId();
  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);
  const [signOutError, setSignOutError] = useState(false);
  const router = useRouter();
  const { isAuthenticated, signOut } = useAuth();

  async function handleSignOut() {
    setSignOutError(false);
    try {
      await signOut();
      router.replace("/login");
    } catch {
      setSignOutError(true);
    }
  }

  return (
    <div className="workspace-dashboard flex min-h-screen bg-slate-50">
      <Sidebar role={role} demo={demo} />
      <MobileNavigation
        id={mobileNavId}
        open={mobileNavOpen}
        role={role}
        demo={demo}
        onClose={closeMobileNav}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          role={role}
          demo={demo}
          mobileNavId={mobileNavId}
          mobileNavOpen={mobileNavOpen}
          onMenuClick={() => setMobileNavOpen(true)}
          onSignOut={!demo && isAuthenticated ? handleSignOut : undefined}
        />
        <main className="workspace-main flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="workspace-content mx-auto w-full max-w-7xl space-y-6">
            {signOutError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Unable to sign out. Please try again.</p>}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
