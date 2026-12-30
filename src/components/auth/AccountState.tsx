"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApplicationState } from "@/components/ui/ApplicationState";
import { buttonStyles } from "@/components/ui/Button";
import { useAuth } from "@/providers/AuthProvider";

const messages = {
  missing_profile: ["Your profile is missing", "Complete your account details to continue."],
  no_role: ["Access is pending", "Set up your cafe or ask your cafe administrator to assign access."],
  pending_access: ["Your access is pending", "Ask your administrator to confirm your membership or customer access."],
  disabled: ["Your account is disabled", "Contact your administrator to review your account."],
  suspended: ["Your access is suspended", "Contact your administrator to restore access."],
  permission_error: ["Unable to verify access", "TasteTrack could not read the account permissions required to open your workspace."],
  network_error: ["Unable to connect", "Check your internet connection and retry to verify your access."],
  error: ["Unable to load account", "We could not verify your access. Please try again."],
} as const;

export function AccountState() {
  const { accessStatus, refreshProfile, signOut } = useAuth();
  const router = useRouter();
  if (!(accessStatus in messages)) return null;

  const [title, description] = messages[accessStatus as keyof typeof messages];
  const canRetry = !["missing_profile", "disabled"].includes(accessStatus);
  return (
    <ApplicationState
      title={title}
      description={description}
      kind={accessStatus === "network_error" ? "network" : accessStatus === "error" ? "error" : "access"}
      onRetry={canRetry ? () => void refreshProfile() : undefined}
      onSignOut={async () => { await signOut(); router.replace("/login"); }}
    >
      {["missing_profile", "no_role", "pending_access", "suspended"].includes(accessStatus) && (
        <Link href="/staff-access" className={buttonStyles({ variant: "outline" })}>Staff invitations</Link>
      )}
      {accessStatus === "no_role" && (
        <Link href="/onboarding" className={buttonStyles()}>Set up a cafe</Link>
      )}
      {accessStatus === "missing_profile" && (
        <Link href="/register" className={buttonStyles()}>Complete profile</Link>
      )}
    </ApplicationState>
  );
}
