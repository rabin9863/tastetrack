"use client";

import { BranchField, fieldText, SelectField, statusOptions, TextField } from "./Fields";
import { OperationEditor } from "./OperationEditor";
import { toDate } from "@/services/cafeService";
import { createStaffProfile, updateStaffProfile } from "@/services/staffService";
import type { Branch } from "@/types";
import type { RecordStatus, StaffProfile } from "@/types/coreDomain";
import { maxStaffBranches } from "@/utils/coreValidation";
import { nepalDateInput } from "@/utils/nepalDate";

export function StaffEditor({ cafeId, staff, branches, onClose, onSuccess }: {
  cafeId: string; staff?: StaffProfile; branches: readonly Branch[];
  onClose: () => void; onSuccess: () => void;
}) {
  const joined = toDate(staff?.joinedAt);
  const assigned = staff?.branchIds ?? [];
  const available = new Set(branches.map(({ id }) => id));
  const extra = assigned.filter((id) => id !== staff?.defaultBranchId);
  const primary = staff?.defaultBranchId ?? "";
  return (
    <OperationEditor title={staff ? "Edit staff record" : "Add staff record"}
      description="Create an employee record for your cafe. Login access is managed through cafe membership."
      submitLabel={staff ? "Save changes" : "Create staff record"} onClose={onClose} onSuccess={onSuccess}
      onSave={async (form) => {
        const input = {
          displayName: fieldText(form, "name"), phoneNumber: fieldText(form, "phone"),
          email: fieldText(form, "email"), jobTitle: fieldText(form, "jobTitle"),
          employmentStatus: fieldText(form, "status") as RecordStatus, defaultBranchId: fieldText(form, "primaryBranch"),
          branchIds: form.getAll("additionalBranches").map(String), joinedDate: fieldText(form, "joinedDate"),
          userId: fieldText(form, "userId"), avatarUrl: fieldText(form, "avatarUrl"),
        };
        return staff ? updateStaffProfile(cafeId, staff.id, input) : createStaffProfile(cafeId, input);
      }}>
      <TextField label="Staff name" name="name" required maxLength={100} defaultValue={staff?.displayName} />
      <TextField label="Job title" name="jobTitle" maxLength={100} defaultValue={staff?.jobTitle ?? ""} />
      <TextField label="Mobile number (optional)" name="phone" type="tel" defaultValue={staff?.phoneNumber ?? ""} />
      <TextField label="Email" name="email" type="email" maxLength={254} defaultValue={staff?.email ?? ""} />
      <BranchField branches={branches} label="Primary branch" name="primaryBranch" emptyLabel="Unassigned" defaultValue={primary} retainedId={primary} />
      <SelectField label="Employment status" name="status" options={statusOptions} defaultValue={staff?.employmentStatus ?? "active"} />
      {branches.length + extra.filter((id) => !available.has(id)).length > 0 && <>
        <fieldset className="space-y-2 rounded-lg border border-slate-200 px-3 pb-3 sm:col-span-2">
          <legend className="px-1 text-sm font-medium">Additional branches (optional)</legend>
          <p className="text-xs text-slate-600">Up to {maxStaffBranches} assignments, including the primary branch.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {[...branches, ...extra.filter((id) => !available.has(id)).map((id) => ({ id, name: "Assigned branch" }))].map(({ id, name }) => (
              <label key={id} className="flex items-center gap-2 text-sm">
                <input className="size-4 accent-red-700" type="checkbox" name="additionalBranches" value={id} defaultChecked={extra.includes(id)} />{name}
              </label>
            ))}
          </div>
        </fieldset>
      </>}
      <TextField label="Joined date" name="joinedDate" type="date" defaultValue={joined ? nepalDateInput(joined) : ""} />
      <TextField label="Existing member UID (optional)" name="userId" maxLength={128} defaultValue={staff?.userId ?? ""} />
      <TextField label="Avatar URL (optional)" name="avatarUrl" type="url" placeholder="https://" maxLength={2048} defaultValue={staff?.avatarUrl ?? ""} wide />
    </OperationEditor>
  );
}
