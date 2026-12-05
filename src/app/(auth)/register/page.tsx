"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import { AuthLoadingState } from "@/components/auth/AuthLoadingState";
import { AuthField } from "@/components/auth/AuthField";
import { AccountState } from "@/components/auth/AccountState";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { getRoleConfig } from "@/config/roles";
import { useAuth } from "@/providers/AuthProvider";
import { duplicateAccountMessage, ensureUserProfile, getFriendlyAuthError, registerWithEmail, requestEmailVerification } from "@/services/authService";
import { accountEmail, accountName, passwordRequirements, registrationPassword } from "@/utils/authValidation";
import { CoreValidationError, optionalPhone } from "@/utils/coreValidation";

export default function RegisterPage() {
  const router = useRouter();
  const { user, role, accessStatus, isLoading, refreshProfile } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);

  useEffect(() => {
    if (isLoading || isSubmitting || !user) return;
    if (role) router.replace(getRoleConfig(role).homePath);
    else if (accessStatus === "no_role") router.replace("/onboarding");
  }, [accessStatus, isLoading, isSubmitting, role, router, user]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const element = event.currentTarget;
    const form = new FormData(element);
    const errors: Record<string, string> = {};
    function read<T>(field: string, validate: (value: string) => T) {
      try {
        return validate(String(form.get(field) ?? ""));
      } catch (error) {
        errors[field] = getFriendlyAuthError(error);
      }
    }
    const name = read("name", accountName);
    const email = user ? undefined : read("email", accountEmail);
    const password = user ? undefined : read("password", registrationPassword);
    if (!user) read("confirmation", (value) => {
      if (!value) throw new CoreValidationError("Confirm your password.");
      if (value !== form.get("password")) throw new CoreValidationError("Passwords must match.");
    });
    const phone = read("phone", optionalPhone);
    setError(null);
    setFieldErrors(errors);
    const firstError = Object.keys(errors)[0];
    if (firstError || !name) {
      (element.elements.namedItem(firstError) as HTMLInputElement | null)?.focus();
      return;
    }
    submitting.current = true;
    setIsSubmitting(true);

    try {
      const account = user ?? (await registerWithEmail(email!, password!)).user;
      await ensureUserProfile(account, name, phone ?? null);
      if (!account.emailVerified) {
        await requestEmailVerification(account).catch(() => undefined);
      }
      await refreshProfile();
    } catch (error) {
      const message = getFriendlyAuthError(error, "We could not complete your registration. Please try again.");
      setError(message);
      for (const field of ["password", "confirmation"]) {
        const input = element.elements.namedItem(field) as HTMLInputElement | null;
        if (input) input.value = "";
      }
    } finally {
      submitting.current = false;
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
            <form className="space-y-4" onSubmit={submit} noValidate aria-busy={isSubmitting}>
              <fieldset className="min-w-0 space-y-4" disabled={isSubmitting}>
              <AuthField label="Full name" name="name" autoComplete="name" required maxLength={100} error={fieldErrors.name} />
              {!user && (
                <>
                  <AuthField label="Email" name="email" type="email" autoComplete="email" required maxLength={254} error={fieldErrors.email} />
                  <AuthField label="Password" name="password" type="password" autoComplete="new-password" required
                    hint={passwordRequirements} error={fieldErrors.password} />
                  <AuthField label="Confirm password" name="confirmation" type="password" autoComplete="new-password" required
                    error={fieldErrors.confirmation} />
                </>
              )}
              <AuthField label="Mobile number (optional)" name="phone" type="tel" autoComplete="tel" placeholder="+977 98XXXXXXXX" error={fieldErrors.phone} />
              </fieldset>
              {error && <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
                <p>{error}</p>
                {error === duplicateAccountMessage && <Link href="/login" className="font-semibold underline">Sign in</Link>}
              </div>}
              <Button type="submit" className="w-full" disabled={isSubmitting}>{isSubmitting ? "Saving account…" : "Continue"}</Button>
            </form>
            {!user && <p className="mt-4 text-center text-sm text-slate-600">Already registered? <Link href="/login" className="font-semibold text-red-700">Sign in</Link></p>}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
