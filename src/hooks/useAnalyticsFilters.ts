"use client";

import { useEffect, useMemo, useState } from "react";
import { getPlanLimit } from "@/config/plans";
import { isBranchRestricted } from "@/config/roles";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import type { AnalyticsReadScope } from "@/services/analytics";
import {
  comparisonRange, historyStart, presetRange, type AnalyticsPreset, type AnalyticsRange,
} from "@/utils/analyticsView";
import { nepalDateInput } from "@/utils/nepalDate";

const currentBranch = "current";
const allBranches = "all";

export function useAnalyticsBranch(consolidated = true) {
  const workspace = useCafeWorkspace();
  const { role, activeMembership } = useAuth();
  const [selection, select] = useState(currentBranch);
  const cafeId = workspace?.activeCafe.id;
  const branches = workspace?.branches ?? [];
  const manager = role === "cafe_owner" || role === "cafe_admin";
  const allowedAll = consolidated && manager && !isBranchRestricted(activeMembership) && workspace?.hasEntitlements
    && (branches.length > 1 || workspace.plan?.limits.branches === null || (workspace.plan?.limits.branches ?? 1) > 1);
  const all = selection === allBranches && allowedAll;
  const branch = branches.find(({ id }) => id === selection) ?? workspace?.activeBranch;
  const branchId = all ? undefined : branch?.id;
  const scope = useMemo<AnalyticsReadScope | null>(() => cafeId && (all || branchId) ? { cafeId, branchId } : null,
    [all, branchId, cafeId]);
  const options = [
    { value: currentBranch, label: workspace?.activeBranch ? `Current branch · ${workspace.activeBranch.name}` : "Current branch" },
    ...(allowedAll ? [{ value: allBranches, label: "All branches" }] : []),
    ...branches.filter(({ id }) => id !== workspace?.activeBranch?.id || id === selection)
      .map(({ id, name, status }) => ({ value: id, label: status === "inactive" ? `${name} · Inactive` : name })),
  ];
  return {
    scope, options, value: options.some(({ value }) => value === selection) ? selection : currentBranch, select,
    label: all ? "All branches" : branch?.name ?? "Current branch",
  };
}

export function useAnalyticsDates(initial: Exclude<AnalyticsPreset, "custom"> = "week") {
  const workspace = useCafeWorkspace();
  const plan = workspace?.plan;
  const [preset, select] = useState<AnalyticsPreset>(initial);
  const [custom, setCustom] = useState<AnalyticsRange | null>(null);
  const [today, setToday] = useState(() => nepalDateInput(new Date()));
  useEffect(() => {
    const interval = setInterval(() => setToday(nepalDateInput(new Date())), 60_000);
    return () => clearInterval(interval);
  }, []);
  const earliest = historyStart(today, plan ? getPlanLimit(plan, "analyticsHistoryMonths") : null);
  const selected = preset !== "custom" ? presetRange(preset, today)
    : custom && (!earliest || custom.through >= earliest) ? custom : presetRange(initial, today);
  const from = earliest && earliest > selected.from ? earliest : selected.from;
  const through = selected.through;
  const range = useMemo(() => ({ from, through }), [from, through]);
  const previous = useMemo(() => {
    const compare = comparisonRange(range, preset === "custom" && !custom ? initial : preset);
    if (earliest && compare.from < earliest) return null;
    return compare;
  }, [custom, earliest, initial, preset, range]);
  return { preset, select, setCustom, range, previous, today, earliest };
}
