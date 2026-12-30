"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { getPlan, type SubscriptionPlan } from "@/config/plans";
import { useAuth } from "@/providers/AuthProvider";
import { observeSubscription, readBranches, readCafe, readSubscription, trialEnd } from "@/services/cafeService";
import type { Branch, Cafe, Subscription } from "@/types";

interface WorkspaceData {
  activeCafe: Cafe;
  branches: Branch[];
  subscription: Subscription | null;
}

interface Workspace extends WorkspaceData {
  activeBranch: Branch | null;
  plan: SubscriptionPlan | null;
  hasEntitlements: boolean;
  selectBranch: (id: string) => void;
  refresh: () => void;
}

type WorkspaceState = {
  status: "loading" | "error" | "missing" | "blocked" | "ready";
  cafeId: string;
  data: WorkspaceData | null;
};

const CafeWorkspaceContext = createContext<Workspace | null>(null);

export function useCafeWorkspace() {
  return useContext(CafeWorkspaceContext);
}

export function useWorkspaceLoader() {
  const { activeMembership } = useAuth();
  const cafeId = activeMembership?.cafeId ?? "";
  const [state, setState] = useState<WorkspaceState>({ status: "loading", cafeId: "", data: null });
  const [attempt, setAttempt] = useState(0);
  const refresh = useCallback(() => setAttempt((previous) => previous + 1), []);
  const retry = useCallback(() => {
    setState({ status: "loading", cafeId, data: null });
    refresh();
  }, [cafeId, refresh]);

  useEffect(() => {
    if (!activeMembership) return;
    let current = true;
    let unsubscribe: (() => void) | undefined;

    function fail(error: unknown) {
      if (process.env.NODE_ENV === "development") console.warn("TasteTrack cafe workspace", error);
      if (current) setState({ status: "error", cafeId, data: null });
    }

    async function load(membership: NonNullable<typeof activeMembership>) {
      try {
        const activeCafe = await readCafe(cafeId);
        const unavailable = !activeCafe || activeCafe.status === "suspended" || activeCafe.status === "rejected"
          || (activeCafe.status === "pending" && membership.role !== "cafe_owner");
        if (unavailable) {
          if (current) setState({ status: activeCafe ? "blocked" : "missing", cafeId, data: null });
          return;
        }

        const [branches, initialSubscription] = await Promise.all([readBranches(cafeId, membership), readSubscription(cafeId)]);
        if (!current) return;
        const receive = (subscription: Subscription | null) => {
          if (current) setState({ status: "ready", cafeId, data: { activeCafe, branches, subscription } });
        };
        receive(initialSubscription);
        unsubscribe = observeSubscription(cafeId, receive, fail);
      } catch (error) {
        fail(error);
      }
    }

    void load(activeMembership);
    return () => { current = false; unsubscribe?.(); };
  }, [activeMembership, attempt, cafeId]);

  return { status: state.cafeId === cafeId ? state.status : "loading", data: state.cafeId === cafeId ? state.data : null, retry, refresh };
}

export function CafeWorkspaceProvider({ data, refresh, children }: { data: WorkspaceData; refresh: () => void; children: ReactNode }) {
  const { activeMembership } = useAuth();
  const [branchId, setBranchId] = useState("");
  const branches = data.branches.filter((branch) => branch.status === "active");
  const activeBranch = branches.find((branch) => branch.id === branchId)
    ?? branches.find((branch) => branch.id === activeMembership?.defaultBranchId)
    ?? branches.find((branch) => branch.isPrimary) ?? branches[0] ?? null;
  const subscription = data.subscription;
  const trialEndsAt = subscription ? trialEnd(subscription) : null;
  const hasEntitlements = subscription?.status === "active" || (
    subscription?.status === "trial" && Boolean(trialEndsAt && trialEndsAt > new Date())
  );

  return (
    <CafeWorkspaceContext.Provider value={{
      ...data, activeBranch, plan: getPlan(subscription?.planId), hasEntitlements, selectBranch: setBranchId, refresh,
    }}>
      {children}
    </CafeWorkspaceContext.Provider>
  );
}
