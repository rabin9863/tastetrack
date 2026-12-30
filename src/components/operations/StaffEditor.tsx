"use client";

import { useState } from "react";
import { BranchField, fieldText, SelectField, statusOptions, TextField } from "./Fields";
import { OperationEditor } from "./OperationEditor";
import { toDate } from "@/services/cafeService";
import { saveStaff } from "@/services/staffService";
import type { Branch } from "@/types";
import type { RecordStatus, StaffProfile } from "@/types/coreDomain";
import { maxStaffBranches } from "@/utils/coreValidation";
import { nepalDateInput } from "@/utils/nepalDate";

export function StaffEditor({ uid, cafeId, staff, branches, isOwner, onClose, onSuccess }: {
  uid: string; cafeId: string; staff?: StaffProfile; branches: readonly Branch[]; isOwner: boolean;
  onClose: () => void; onSuccess: () => void;
}) {
  const [id] = useState(() => staff?.id ?? crypto.randomUUID());
  const accessExists = Boolean(staff?.userId || staff?.loginState === "pending");
  const ownerFields = !accessExists || isOwner;
  const joined = toDate(staff?.joinedAt);
  const assigned = staff?.branchIds ?? [];
  const eligible = branches.filter(({ id, status }) => status === "active" || assigned.includes(id));
  const available = new Set(eligible.map(({ id }) => id));
  const extra = assigned.filter((id) => id !== staff?.defaultBranchId);
  const primary = staff?.defaultBranchId ?? "";
  return (
    <OperationEditor title={staff ? "Edit staff record" : "Add staff record"}
      submitLabel={staff ? "Save changes" : "Create staff record"} onClose={onClose} onSuccess={onSuccess}
      onSave={async (form) => {
        const input = {
          displayName: fieldText(form, "name"), phoneNumber: fieldText(form, "phone"),
          email: accessExists ? staff?.email : fieldText(form, "email"), jobTitle: fieldText(form, "jobTitle"),
          employmentStatus: ownerFields ? fieldText(form, "status") as RecordStatus : staff!.employmentStatus,
          defaultBranchId: ownerFields ? fieldText(form, "primaryBranch") : staff?.defaultBranchId,
          branchIds: ownerFields ? form.getAll("additionalBranches").map(String) : assigned, joinedDate: fieldText(form, "joinedDate"),
          avatarUrl: fieldText(form, "avatarUrl"),
        };
        return saveStaff(uid, cafeId, id, input, !staff);
      }}>
      <TextField label="Staff name" name="name" required maxLength={100} defaultValue={staff?.displayName} />
      <TextField label="Job title" name="jobTitle" maxLength={100} defaultValue={staff?.jobTitle ?? ""} />
      <TextField label="Mobile number (optional)" name="phone" type="tel" defaultValue={staff?.phoneNumber ?? ""} />
      <TextField label="Email" name="email" type="email" maxLength={254} readOnly={accessExists} defaultValue={staff?.email ?? ""} />
      <BranchField branches={eligible} label="Primary branch" name="primaryBranch" emptyLabel="Unassigned" defaultValue={primary} retainedId={primary} disabled={!ownerFields} />
      <SelectField label="Employment status" name="status" options={statusOptions} disabled={!ownerFields} defaultValue={staff?.employmentStatus ?? "active"} />
      {eligible.length + extra.filter((id) => !available.has(id)).length > 0 && <>
        <fieldset className="space-y-2 rounded-lg border border-slate-200 px-3 pb-3 sm:col-span-2">
          <legend className="px-1 text-sm font-medium">Additional branches (optional)</legend>
          <p className="text-xs text-slate-600">Up to {maxStaffBranches} assignments, including the primary branch.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {[...eligible, ...extra.filter((id) => !available.has(id)).map((id) => ({ id, name: "Assigned branch" }))].map(({ id, name }) => (
              <label key={id} className="flex items-center gap-2 text-sm">
                <input className="size-4 accent-red-700" type="checkbox" name="additionalBranches" disabled={!ownerFields} value={id} defaultChecked={extra.includes(id)} />{name}
              </label>
            ))}
          </div>
        </fieldset>
      </>}
      <TextField label="Joined date" name="joinedDate" type="date" defaultValue={joined ? nepalDateInput(joined) : ""} />
      <TextField label="Avatar URL (optional)" name="avatarUrl" type="url" placeholder="https://" maxLength={2048} defaultValue={staff?.avatarUrl ?? ""} wide />
    </OperationEditor>
  );
}
