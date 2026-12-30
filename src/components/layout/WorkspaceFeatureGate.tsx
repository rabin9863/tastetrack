"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { buttonStyles } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { isBranchRestricted } from "@/config/roles";
import { getRouteFeature } from "@/config/featureAccess";
import { featureGroups, hasPlanFeature, publicPlans } from "@/config/plans";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";

const featureLabels = Object.assign({}, ...Object.values(featureGroups)) as Record<string, string>;

export function WorkspaceFeatureGate({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const workspace = useCafeWorkspace();
  const { role, activeMembership } = useAuth();
  const feature = getRouteFeature(path);

  if (!workspace || !feature || path === "/dashboard") return children;
  if (feature === "historicalImport" && isBranchRestricted(activeMembership)) {
    return <EmptyState icon={LockKeyhole} title="Cafe-wide access required"
      description="Ask the cafe owner to run a historical data import." />;
  }
  if (workspace.hasEntitlements && hasPlanFeature(workspace.plan, feature)) return children;

  const title = featureLabels[feature];
  const eligible = publicPlans.find((plan) => hasPlanFeature(plan, feature));
  const available = workspace.hasEntitlements;

  return (
    <div className="space-y-4">
      {available && eligible && role !== "cafe_staff" && <Badge variant="info">Available on {eligible.name}</Badge>}
      <EmptyState
        icon={LockKeyhole}
        title={available ? `${title} is locked` : "Subscription access is paused"}
        description={available && eligible
          ? `${title} is included with ${eligible.name}. Cafe owners can review plan options in Subscription.`
          : "An active subscription or trial is required. Contact your cafe owner or platform administrator."}
        action={role === "cafe_owner" && <Link href="/subscription" className={buttonStyles()}>View subscription</Link>}
      />
    </div>
  );
}
