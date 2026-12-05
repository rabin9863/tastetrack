"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { EmailVerification } from "@/components/auth/EmailVerification";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAuth } from "@/providers/AuthProvider";

export default function StaffProfilePage() {
  const { profile, user, signOut } = useAuth();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState(false);

  async function logOut() {
    setSigningOut(true);
    setError(false);
    try {
      await signOut();
      router.replace("/login");
    } catch {
      setSigningOut(false);
      setError(true);
    }
  }

  return (
    <>
      <PageHeader title="Your profile" />
      <section className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <Avatar name={profile?.displayName} className="size-12" />
        <div className="min-w-0 flex-1">
          <h2 className="break-words font-semibold">{profile?.displayName}</h2>
          <p className="break-words text-sm text-slate-600">{user?.email}</p>
        </div>
        <Button variant="outline" onClick={() => void logOut()} disabled={signingOut}>{signingOut ? "Signing out…" : "Sign out"}</Button>
        {error && <p className="w-full text-sm text-red-800" role="alert">Unable to sign out. Please try again.</p>}
      </section>
      <EmailVerification />
    </>
  );
}
