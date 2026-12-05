"use client";

import { useCallback, useState } from "react";
import { ManagementDialog } from "@/components/platform/ManagementDialog";
import { ApplicationState } from "@/components/ui/ApplicationState";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PanelSkeleton } from "@/components/ui/PanelSkeleton";
import { StatusBadge } from "@/components/ui/SubscriptionDetails";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { useAuth } from "@/providers/AuthProvider";
import { postSale } from "@/services/sales";
import type { PlatformUserPage, PlatformUserRow } from "@/types/platformUsers";

export default function SuperAdminUsersPage() {
  const { user } = useAuth();
  const [draftEmail, setDraftEmail] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("");
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [target, setTarget] = useState<PlatformUserRow | null>(null);
  const after = cursors.at(-1);
  const read = useCallback(() => user
    ? postSale<PlatformUserPage>(user, "/api/platform/users", { action: "list", email, status: status || null, after }) : Promise.resolve(null),
  [user, email, status, after]);
  const result = useWorkspaceRead(read);
  const next = result.data?.next;
  const enable = target?.status === "disabled";
  return <>
    <PageHeader title="Users" description="Search TasteTrack accounts and manage their workspace access." />
    <form className="grid items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,12rem)_auto]"
      onSubmit={(event) => { event.preventDefault(); setEmail(draftEmail.trim()); setCursors([null]); }}>
      <label className="grid min-w-0 gap-1 text-sm font-medium">Account email
        <input type="email" value={draftEmail} onChange={(event) => setDraftEmail(event.target.value)} maxLength={254}
          className="min-w-0 rounded-lg border border-slate-300 px-3 py-2" />
      </label>
      <label className="grid min-w-0 gap-1 text-sm font-medium">Account status
        <select aria-label="Account status" value={status} onChange={(event) => { setStatus(event.target.value); setCursors([null]); }} className="min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2">
          <option value="">All statuses</option><option value="active">Active</option><option value="disabled">Disabled</option>
        </select>
      </label>
      <Button type="submit">Search</Button>
    </form>
    {result.status === "loading" && <PanelSkeleton label="Loading user accounts" />}
    {result.status === "error" && <ApplicationState title="User accounts unavailable" description="Check your platform access or retry." onRetry={result.retry} />}
    {result.data?.rows.length === 0 && <EmptyState title="No matching users" description="Check the email address or status filter." />}
    {result.data?.rows.length ? <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
      {result.data.rows.map((row) => <li className="flex flex-wrap items-center gap-3 p-4" key={row.uid}>
        <div className="min-w-0 flex-1">
          <p className="break-words font-semibold">{row.displayName}</p>
          <p className="break-words text-sm text-slate-600">{row.email}</p>
        </div>
        <StatusBadge status={row.status} />
        {row.manageable && <Button size="sm" variant="outline" onClick={() => setTarget(row)}>{row.status === "disabled" ? "Enable" : "Disable"}</Button>}
      </li>)}
    </ul> : null}
    {(next || cursors.length > 1) && <nav className="flex justify-end gap-2" aria-label="User pages">
      <Button variant="outline" size="sm" disabled={cursors.length < 2} onClick={() => setCursors(cursors.slice(0, -1))}>Previous</Button>
      <Button variant="outline" size="sm" disabled={!next} onClick={() => setCursors([...cursors, next!])}>Next</Button>
    </nav>}
    {target && user && <ManagementDialog action={{
      title: enable ? "Enable workspace access?" : "Disable workspace access?",
      description: enable ? `Restore TasteTrack access for ${target.displayName} according to their workspace permissions.`
        : `Pause all TasteTrack workspace access for ${target.displayName}.`,
      confirmLabel: enable ? "Enable access" : "Disable access",
      execute: async () => { await postSale(user, "/api/platform/users", { action: "status", uid: target.uid, status: enable ? "active" : "disabled" }); },
    }} onClose={() => setTarget(null)} onSuccess={result.retry} />}
  </>;
}
