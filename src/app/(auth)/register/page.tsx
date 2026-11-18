"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import { AuthLoadingState } from "@/components/auth/AuthLoadingState";
import { AccountState } from "@/components/auth/AccountState";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { getRoleConfig } from "@/config/roles";
import { useAuth } from "@/providers/AuthProvider";
import { ensureUserProfile, getFriendlyAuthError, registerWithEmail } from "@/services/authService";
import { normalizeNepalPhoneNumber } from "@/utils/phone";

export default function RegisterPage() {
  const router = useRouter();
  const { user, role, accessStatus, isLoading, refreshProfile } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isLoading || isSubmitting || !user) return;
    if (role) router.replace(getRoleConfig(role).homePath);
    else if (accessStatus === "no_role") router.replace("/onboarding");
  }, [accessStatus, isLoading, isSubmitting, role, router, user]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const phone = String(form.get("phone") ?? "").trim();
    const normalized = phone ? normalizeNepalPhoneNumber(phone) : null;
    if (name.length < 2 || (normalized && !normalized.isValid)) {
      setError(name.length < 2 ? "Enter your name." : normalized?.error ?? "Enter a valid phone number.");
      return;
    }
    setError(null);
    setIsSubmitting(true);

    try {
      const account = user ?? (await registerWithEmail(
        String(form.get("email")), String(form.get("password")),
      )).user;
      await ensureUserProfile(account, name, normalized?.normalized ?? null);
      await refreshProfile();
    } catch (error) {
      setError(getFriendlyAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!isSubmitting && (isLoading || role || (user && accessStatus === "no_role"))) {
    return <AuthLoadingState message="Preparing your account" />;
  }
  if (user && !isSubmitting && accessStatus !== "missing_profile") return <AccountState />;

  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />
      <main className="mx-auto grid max-w-4xl gap-10 px-5 py-16 md:grid-cols-2">
        <section>
          <div className="grid size-12 place-items-center rounded-xl bg-red-50 text-red-700">
            <Building2 className="size-6" aria-hidden="true" />
          </div>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight text-slate-950">Set up your cafe workspace</h1>
          <p className="mt-4 text-sm leading-6 text-slate-600">Create an account with email and continue to cafe setup.</p>
        </section>
        <Card>
          <CardHeader>
            <CardTitle>{user ? "Complete your profile" : "Create your account"}</CardTitle>
            <CardDescription>{user?.email ?? "Use an email address you can access."}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit}>
              <label className="block space-y-1.5 text-sm font-medium">Full name
                <Input name="name" autoComplete="name" required minLength={2} maxLength={100} />
              </label>
              {!user && (
                <>
                  <label className="block space-y-1.5 text-sm font-medium">Email
                    <Input name="email" type="email" autoComplete="email" required maxLength={254} />
                  </label>
                  <label className="block space-y-1.5 text-sm font-medium">Password
                    <Input name="password" type="password" autoComplete="new-password" required minLength={6} />
                  </label>
                </>
              )}
              <label className="block space-y-1.5 text-sm font-medium">Mobile number (optional)
                <Input name="phone" type="tel" autoComplete="tel" placeholder="+977 98XXXXXXXX" />
              </label>
              {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
              <Button type="submit" className="w-full" disabled={isSubmitting}>{isSubmitting ? "Saving account…" : "Continue"}</Button>
            </form>
            {!user && <p className="mt-4 text-center text-sm text-slate-600">Already registered? <Link href="/login" className="font-semibold text-red-700">Sign in</Link></p>}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
