"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AccountState } from "@/components/auth/AccountState";
import { AuthLoadingState } from "@/components/auth/AuthLoadingState";
import { canAccessRoute } from "@/config/routeAccess";
import { useAuth } from "@/providers/AuthProvider";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { accessStatus, isAuthenticated, isLoading, role } = useAuth();
  const canAccess = canAccessRoute(role, pathname);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    } else if (["no_role", "pending_access", "missing_profile"].includes(accessStatus)) {
      router.replace("/pending-access");
    } else if (accessStatus === "active" && !canAccess) {
      router.replace(role === "super_admin" ? "/super-admin" : "/unauthorized");
    }
  }, [accessStatus, canAccess, isAuthenticated, isLoading, pathname, role, router]);

  if (isLoading || !isAuthenticated || (accessStatus === "active" && !canAccess)) {
    return <AuthLoadingState />;
  }
  if (accessStatus !== "active") return <AccountState />;

  return children;
}
