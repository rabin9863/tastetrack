"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { publicPlans, type PlanId } from "@/config/plans";
import { changeSubscriptionPlan, setCafeStatus, setSubscriptionStatus } from "@/services/platformService";
import { ManagementDialog } from "./ManagementDialog";
import type { Cafe, Subscription } from "@/types";

export function CafeActions({ cafe, onSuccess }: { cafe: Cafe; onSuccess: () => void }) {
  const [status, setStatus] = useState<"active" | "suspended" | null>(null);
  const activate = status === "active";
  return (
    <>
      {cafe.status !== "active" && <Button size="sm" variant="outline" onClick={() => setStatus("active")}>Activate</Button>}
      {cafe.status !== "suspended" && <Button size="sm" variant="outline" onClick={() => setStatus("suspended")}>Suspend</Button>}
      {status && <ManagementDialog action={{
        title: activate ? "Activate cafe?" : "Suspend cafe?",
        description: activate
          ? `Restore workspace access for eligible members of ${cafe.name}.`
          : `Pause workspace access for members of ${cafe.name}.`,
        confirmLabel: activate ? "Activate cafe" : "Suspend cafe",
        execute: () => setCafeStatus(cafe.id, status),
      }} onClose={() => setStatus(null)} onSuccess={onSuccess} />}
    </>
  );
}

export function SubscriptionActions({
  subscription, cafeName, onSuccess,
}: { subscription: Subscription; cafeName: string; onSuccess: () => void }) {
  const [action, setAction] = useState<"active" | "suspended" | "plan" | null>(null);
  const [plan, setPlan] = useState(subscription.planId);
  const activate = action === "active";
  const changePlan = action === "plan";

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => { setPlan(subscription.planId); setAction("plan"); }}>Change plan</Button>
      {subscription.status !== "active" && <Button size="sm" variant="outline" onClick={() => setAction("active")}>Activate</Button>}
      {subscription.status !== "suspended" && <Button size="sm" variant="outline" onClick={() => setAction("suspended")}>Suspend</Button>}
      {action && <ManagementDialog action={{
        title: changePlan ? "Change subscription plan" : activate ? "Activate subscription?" : "Suspend subscription?",
        description: changePlan
          ? `Choose the new plan and entitlements for ${cafeName}.`
          : activate ? `Enable subscription access for ${cafeName}.` : `Pause plan features for ${cafeName}.`,
        confirmLabel: changePlan ? "Save plan" : activate ? "Activate subscription" : "Suspend subscription",
        execute: () => changePlan
          ? changeSubscriptionPlan(subscription.id, plan)
          : setSubscriptionStatus(subscription.id, activate ? "active" : "suspended"),
      }} onClose={() => setAction(null)} onSuccess={onSuccess}>
        {changePlan && (
          <div className="mt-4">
            <label htmlFor="subscription-plan" className="block text-sm font-semibold">Plan</label>
            <select id="subscription-plan" className="mt-2 block w-full rounded-lg border border-slate-200 p-2"
              value={plan} onChange={(event) => setPlan(event.target.value as PlanId)}>
              {publicPlans.map((option) => <option value={option.id} key={option.id}>{option.name}</option>)}
            </select>
          </div>
        )}
      </ManagementDialog>}
    </>
  );
}
