"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { AuthLoadingState } from "@/components/auth/AuthLoadingState";
import { EmailVerification } from "@/components/auth/EmailVerification";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { Button, buttonStyles } from "@/components/ui/Button";
import { getRoleConfig } from "@/config/roles";
import { ROLE_LABELS } from "@/constants/roles";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { useAuth } from "@/providers/AuthProvider";
import { submitCoreMutation } from "@/services/coreMutations";
import type { CafeRole } from "@/types";

type Invitation = { id: string; cafeName: string; role: CafeRole };

export default function StaffInvitationsPage() {
  const { user, isLoading, refreshProfile, role, signOut } = useAuth();
  const [verifiedUid, setVerifiedUid] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();
  const uid = user?.uid ?? "";
  const verified = Boolean(user && (user.emailVerified || verifiedUid === uid));
  const read = useCallback(() => verified
    ? submitCoreMutation<{ invitations: Invitation[] }>(uid, "/api/staff-access", { action: "list" })
    : Promise.resolve({ invitations: [] }), [uid, verified]);
  const list = useWorkspaceRead(read);

  async function accept(id: string) {
    setPending(id);
    setError("");
    try {
      const access = await submitCoreMutation<{ cafeId: string; role: CafeRole }>(uid, "/api/staff-access", { action: "accept", id });
      await refreshProfile(access.cafeId);
      router.replace(getRoleConfig(access.role).homePath);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not accept this invitation.");
    } finally {
      setPending("");
    }
  }

  return <div className="min-h-screen bg-[var(--background)]">
    <PublicHeader />
    <main className="mx-auto max-w-xl space-y-5 px-4 py-11">
      <h1 className="text-2xl font-semibold">Staff invitations</h1>
      {isLoading ? <AuthLoadingState /> : !user ? <>
        <p>Sign in with the email address on your staff record. Use account recovery to set a password if you received a setup invitation.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/login?next=%2Fstaff-access" className={buttonStyles()}>Sign in to accept</Link>
          <Link href="/forgot-password" className={buttonStyles({ variant: "outline" })}>Set or reset password</Link>
        </div>
      </> : !verified ? <EmailVerification onVerified={() => setVerifiedUid(uid)} /> : <>
        {list.status === "loading" && <p role="status">Checking staff invitations…</p>}
        {list.status === "error" && <Button variant="outline" onClick={list.retry}>Retry loading invitations</Button>}
        {list.status === "ready" && (list.data?.invitations.length ? <ul className="divide-y rounded-xl border border-slate-200 bg-white px-4">
          {list.data.invitations.map((invite) => <li className="flex flex-wrap items-center justify-between gap-3 py-4" key={invite.id}>
            <div><p className="font-semibold">{invite.cafeName}</p><p className="text-sm text-slate-600">{ROLE_LABELS[invite.role]}</p></div>
            <Button disabled={Boolean(pending)} onClick={() => void accept(invite.id)}>{pending === invite.id ? "Accepting…" : "Accept invitation"}</Button>
          </li>)}
        </ul> : <p>No pending invitations for {user.email}.</p>)}
        {error && <div className="space-y-2">
          <p role="alert" className="text-sm text-red-800">{error}</p>
          <Link href="/forgot-password" className={buttonStyles({ variant: "outline" })}>Set or reset password</Link>
        </div>}
      </>}
      {!isLoading && user && <div className="flex flex-wrap gap-2">
        {role && <Link className={buttonStyles({ variant: "outline" })} href={getRoleConfig(role).homePath}>Return to workspace</Link>}
        <Button variant="outline" onClick={async () => {
          await signOut();
          router.replace("/login?next=%2Fstaff-access");
        }}>Sign out</Button>
      </div>}
    </main>
  </div>;
}
