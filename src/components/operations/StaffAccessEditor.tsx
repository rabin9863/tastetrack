"use client";

import { useRef } from "react";
import { fieldText, SelectField } from "./Fields";
import { OperationEditor } from "./OperationEditor";
import { ROLE_LABELS } from "@/constants/roles";
import { manageStaffAccess, type StaffAccessAction } from "@/services/staffService";
import type { CafeMembership } from "@/types";
import type { StaffProfile } from "@/types/coreDomain";

const actionLabels: Record<StaffAccessAction, string> = {
  activate: "Activate login access",
  manage: "Manage permissions",
  resend: "Resend account setup",
  reset: "Password reset",
  revoke: "Revoke login access",
};

export function StaffAccessEditor({ uid, cafeId, staff, member, action, onClose, onSuccess }: {
  uid: string; cafeId: string; staff: StaffProfile; member?: CafeMembership; action: StaffAccessAction;
  onClose: () => void; onSuccess: (message: string) => void;
}) {
  const title = action === "activate" && (staff.loginState === "revoked" || member?.status === "suspended") ? "Reactivate login access" : actionLabels[action];
  const description = action === "revoke" ? "This employee’s cafe membership will be suspended immediately."
    : action === "reset" ? "Request a Firebase password reset for the employee’s current account email."
    : action === "activate" ? "The employee must sign in with the account email, verify it, and accept the cafe invitation."
    : action === "resend" ? "Request another Firebase account setup email."
    : "Choose the cafe role. Edit the staff record to change branch assignments.";
  const result = useRef("");
  return <OperationEditor title={title} description={description} submitLabel={title} destructive={action === "revoke"}
    onClose={onClose} onSuccess={() => onSuccess(result.current)}
    onSave={async (form) => {
      const response = await manageStaffAccess(uid, cafeId, staff.id, action, fieldText(form, "role") || undefined);
      result.current = response.email === "emulator" ? "Firebase Auth emulator recorded the email request."
        : response.email === "requested" ? "Firebase accepted the email request. Ask the employee to check their inbox."
        : response.email === "unconfirmed" ? "Email delivery could not be confirmed. Retry or ask the employee to use account recovery."
        : response.email === "recent" ? "A setup or recovery request is already in progress or was attempted recently."
        : action === "revoke" ? "Cafe login access revoked." : "Cafe permissions saved.";
    }}>
    {(action === "activate" || action === "manage") && <>
      <SelectField label="Cafe role" name="role" options={[
        { value: "cafe_staff", label: ROLE_LABELS.cafe_staff },
        { value: "cafe_admin", label: ROLE_LABELS.cafe_admin },
      ]} defaultValue={member?.role === "cafe_admin" || staff.pendingLoginRole === "cafe_admin" ? "cafe_admin" : "cafe_staff"} />
      <p className="self-center break-all text-sm text-slate-600">{staff.email ?? "Add an email address to the staff record first."}</p>
    </>}
  </OperationEditor>;
}
