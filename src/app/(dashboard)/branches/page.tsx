"use client";

import { useState } from "react";
import { Building2, Plus } from "lucide-react";
import { OperationEditor } from "@/components/operations/OperationEditor";
import { OperationNotice, RecordBadge } from "@/components/operations/OperationsList";
import { WorkspaceContactFields, workspaceContactInput } from "@/components/operations/WorkspaceContactFields";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { submitCoreMutation } from "@/services/coreMutations";
import type { Branch } from "@/types";

type BranchEditor = { action: "create"; id: string } | { action: "edit" | "activate" | "deactivate"; branch: Branch };

export default function BranchesPage() {
  const workspace = useCafeWorkspace();
  const { user, role } = useAuth();
  const [editor, setEditor] = useState<BranchEditor | null>(null);
  const [notice, setNotice] = useState("");
  if (!workspace || !user) return null;
  const { activeCafe, branches, plan } = workspace;
  const isOwner = role === "cafe_owner" && activeCafe.ownerUserId === user.uid;
  const activeCount = branches.filter(({ status }) => status === "active").length;
  const ordered = [...branches].sort((left, right) => Number(right.isPrimary) - Number(left.isPrimary)
    || left.name.localeCompare(right.name));
  const add = isOwner && <Button onClick={() => setEditor({ action: "create", id: crypto.randomUUID() })}>
    <Plus className="size-4" /> Add branch
  </Button>;
  const current = editor && "branch" in editor ? editor.branch : undefined;
  const title = editor?.action === "create" ? "Add branch" : editor?.action === "edit" ? "Edit branch"
    : editor?.action === "activate" ? "Activate branch" : "Deactivate branch";

  return (
    <>
      <PageHeader title="Branches" description={isOwner
        ? `${activeCount} active ${activeCount === 1 ? "branch" : "branches"}${plan?.limits.branches != null ? ` · ${plan.limits.branches} on ${plan.name}` : ""}`
        : "Locations available to this account."} actions={add} />
      <OperationNotice message={notice} />
      {ordered.length ? (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-5">
          {ordered.map((branch) => (
            <li key={branch.id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
              <div className="flex min-w-0 items-start gap-3">
                <Building2 className="size-5 shrink-0 text-red-700" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="break-words font-semibold">{branch.name}{branch.isPrimary && <span className="ml-2 text-xs font-medium text-slate-600">Primary</span>}</p>
                  {[branch.address, branch.municipality, branch.district, branch.province].filter(Boolean).length > 0 &&
                    <p className="break-words text-slate-600">{[branch.address, branch.municipality, branch.district, branch.province].filter(Boolean).join(", ")}</p>}
                  {branch.phone && <p className="text-slate-600">{branch.phone}</p>}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <RecordBadge status={branch.status} />
                {isOwner && <>
                  <Button size="sm" variant="ghost" onClick={() => setEditor({ action: "edit", branch })}>Edit</Button>
                  {!branch.isPrimary && branch.id !== activeCafe.id && <Button size="sm" variant="outline"
                    onClick={() => setEditor({ action: branch.status === "active" ? "deactivate" : "activate", branch })}>
                    {branch.status === "active" ? "Deactivate" : "Activate"}
                  </Button>}
                </>}
              </div>
            </li>
          ))}
        </ul>
      ) : <EmptyState icon={Building2} title="No branches" description="Locations appear here after they are added." action={add} />}
      {editor && <OperationEditor title={title} submitLabel={title} destructive={editor.action === "deactivate"}
        description={editor.action === "deactivate" ? "This location will stop accepting new orders. Order, bill, and analytics history will stay available." : undefined}
        onClose={() => setEditor(null)} onSuccess={() => { setNotice("Branch saved."); workspace.refresh(); }}
        onSave={(form) => submitCoreMutation(user.uid, "/api/branches", { cafeId: activeCafe.id,
          id: editor.action === "create" ? editor.id : editor.branch.id, action: editor.action, fields: workspaceContactInput(form) })}>
        {(editor.action === "create" || editor.action === "edit") && <WorkspaceContactFields record={current} kind="Branch" />}
      </OperationEditor>}
    </>
  );
}
