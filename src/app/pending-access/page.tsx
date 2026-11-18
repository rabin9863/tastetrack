"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AccountState } from "@/components/auth/AccountState";
import { AuthLoadingState } from "@/components/auth/AuthLoadingState";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { getRoleConfig } from "@/config/roles";
import { useAuth } from "@/providers/AuthProvider";

export default function PendingAccessPage() {
  const { isLoading, isAuthenticated, role } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    if (role) router.replace(getRoleConfig(role).homePath);
    else if (!isAuthenticated) router.replace("/login");
  }, [isLoading, isAuthenticated, role, router]);

  return (
    <div className="min-h-screen bg-[var(--surface-muted)]">
      <PublicHeader />
      <main className="px-4 py-8">
        {isLoading || !isAuthenticated || role ? <AuthLoadingState /> : <AccountState />}
      </main>
    </div>
  );
}
