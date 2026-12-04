"use client";

import { advancedAnalyticsFeatures } from "@/config/analytics";
import { hasPlanFeature } from "@/config/plans";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { canReadAnalytics } from "@/services/analytics";

export function useAdvancedAnalytics() {
  const { user, role } = useAuth();
  const workspace = useCafeWorkspace();
  const plan = workspace?.plan ?? null;
  const active = workspace?.hasEntitlements ?? false;
  return {
    user,
    rfm: canReadAnalytics("customers", role, plan, active) && hasPlanFeature(plan, advancedAnalyticsFeatures.rfm),
    menu: canReadAnalytics("products", role, plan, active) && hasPlanFeature(plan, advancedAnalyticsFeatures.menu),
  };
}
