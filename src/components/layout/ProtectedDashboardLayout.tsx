"use client";

import { useRouter } from "next/navigation";
import { AuthLoadingState } from "@/components/auth/AuthLoadingState";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WorkspaceFeatureGate } from "@/components/layout/WorkspaceFeatureGate";
import { Button } from "@/components/ui/Button";
import { ApplicationState } from "@/components/ui/ApplicationState";
import { isCafeRole } from "@/config/roles";
import { useAuth } from "@/providers/AuthProvider";
import { CafeWorkspaceProvider, useWorkspaceLoader } from "@/providers/CafeWorkspaceProvider";

function CafeDashboardShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { role, signOut, activeMembership, memberships, selectCafe } = useAuth();
  const { status, data, retry, refresh } = useWorkspaceLoader();

  if (!role || status === "loading") return <AuthLoadingState message="Opening your cafe workspace" />;
  if (!data) {
    const title = status === "blocked" ? "Cafe access is paused"
      : status === "missing" ? "Cafe workspace is missing" : "Unable to load cafe";
    const description = status === "blocked"
      ? "Contact the platform administrator to review this cafe's status."
      : "Check your connection or ask your administrator to review your cafe access.";
    const alternateCafe = memberships.find((member) => member.status === "active" && member.cafeId !== activeMembership?.cafeId);
    return <ApplicationState title={title} description={description} onRetry={retry}
      onSignOut={async () => { await signOut(); router.replace("/login"); }}>
      {alternateCafe && <Button variant="outline" onClick={() => selectCafe(alternateCafe.cafeId)}>Switch cafe</Button>}
    </ApplicationState>;
  }

  return (
    <CafeWorkspaceProvider data={data} refresh={refresh} key={data.activeCafe.id}>
      <DashboardShell role={role}>
        <WorkspaceFeatureGate>{children}</WorkspaceFeatureGate>
      </DashboardShell>
    </CafeWorkspaceProvider>
  );
}

function AuthenticatedDashboardShell({ children }: { children: React.ReactNode }) {
  const { role } = useAuth();

  if (!role) return <AuthLoadingState />;
  if (isCafeRole(role)) return <CafeDashboardShell>{children}</CafeDashboardShell>;
  return <DashboardShell role={role}>{children}</DashboardShell>;
}

export function ProtectedDashboardLayout({ children }: { children: React.ReactNode }) {
  return <ProtectedRoute><AuthenticatedDashboardShell>{children}</AuthenticatedDashboardShell></ProtectedRoute>;
}
