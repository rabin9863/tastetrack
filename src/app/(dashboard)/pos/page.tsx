"use client";

import { PosWorkspace } from "@/components/operations/PosWorkspace";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { hasPermission } from "@/config/roles";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";

export default function PointOfSalePage() {
  const workspace = useCafeWorkspace();
  const { role, user } = useAuth();
  const cafe = workspace?.activeCafe;
  const branch = workspace?.activeBranch;

  if (!cafe || !branch || !user || !hasPermission(role, "orders:create")) {
    return <>
      <PageHeader title="Point of sale" />
      <EmptyState title="No checkout branch available" description="Select an active branch or ask your cafe manager to check your assignment." />
    </>;
  }

  return <PosWorkspace key={`${cafe.id}/${branch.id}/${user.uid}`} cafeId={cafe.id} cafeName={cafe.name}
    branchId={branch.id} branchName={branch.name} user={user} canCreateCustomer={hasPermission(role, "customers:create")} />;
}
