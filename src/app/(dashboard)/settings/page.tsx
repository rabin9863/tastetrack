"use client";

import Link from "next/link";
import { useState } from "react";
import { fieldText, TextField } from "@/components/operations/Fields";
import { OperationEditor } from "@/components/operations/OperationEditor";
import { OperationNotice } from "@/components/operations/OperationsList";
import { WorkspaceContactFields, workspaceContactInput } from "@/components/operations/WorkspaceContactFields";
import { Button, buttonStyles } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { submitCoreMutation } from "@/services/coreMutations";

export default function CafeSettingsPage() {
  const workspace = useCafeWorkspace();
  const { role, user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState("");
  if (!workspace || !user) return null;
  const cafe = workspace.activeCafe;
  const owner = role === "cafe_owner" && cafe.ownerUserId === user.uid;
  const address = [cafe.address, cafe.municipality, cafe.district, cafe.province].filter(Boolean).join(", ");
  const details = [
    ["Cafe name", cafe.name], ["Business type", cafe.businessType], ["Business phone", cafe.phone],
    ["Business email", cafe.email], ["Business address", address], ["Receipt PAN", cafe.panNumber],
  ];
  return <>
    <PageHeader title="Cafe settings" actions={owner && <Button onClick={() => setEditing(true)}>Edit cafe settings</Button>} />
    <OperationNotice message={notice} />
    <dl className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
      {details.map(([label, value]) => <div key={label}>
        <dt className="text-sm text-slate-600">{label}</dt>
        <dd className="break-words font-medium text-slate-900">{value || "—"}</dd>
      </div>)}
    </dl>
    <div><Link href="/branches" className={buttonStyles({ variant: "outline" })}>{owner ? "Manage branches" : "View branches"}</Link></div>
    {editing && <OperationEditor title="Edit cafe settings"
      description="Business email and PAN appear on future receipts. Branch phone and address take precedence when available."
      onClose={() => setEditing(false)} onSuccess={() => { setNotice("Cafe settings saved."); workspace.refresh(); }}
      onSave={(form) => submitCoreMutation(user.uid, "/api/cafe-settings", { cafeId: cafe.id, fields: {
        ...workspaceContactInput(form), email: fieldText(form, "email"),
        businessType: fieldText(form, "businessType"), panNumber: fieldText(form, "panNumber"),
      } })}>
      <WorkspaceContactFields record={cafe} kind="Cafe" />
      <TextField label="Business email" name="email" type="email" maxLength={254} defaultValue={cafe.email ?? ""} />
      <TextField label="Business type" name="businessType" maxLength={60} defaultValue={cafe.businessType ?? ""} />
      <TextField label="Receipt PAN" name="panNumber" maxLength={32} defaultValue={cafe.panNumber ?? ""} />
    </OperationEditor>}
  </>;
}
