"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LogIn } from "lucide-react";
import { AccountState } from "@/components/auth/AccountState";
import { AuthField } from "@/components/auth/AuthField";
import { AuthLoadingState } from "@/components/auth/AuthLoadingState";
import { canAccessRoute } from "@/config/routeAccess";
import { buttonStyles } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { getRoleConfig } from "@/config/roles";
import { getFriendlyAuthError } from "@/services/authService";
import { useAuth } from "@/providers/AuthProvider";
import { accountEmail, loginPassword } from "@/utils/authValidation";

export default function LoginPage() {
  const router = useRouter();
  const { accessStatus, isAuthenticated, isLoading, role, signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);

  useEffect(() => {
    if (isLoading || !isAuthenticated) {
      return;
    }

    const next = new URLSearchParams(window.location.search).get("next");
    if (next === "/staff-access") {
      router.replace(next);
    } else if (role) {
      const target = next?.startsWith("/") ? URL.parse(next, window.location.origin) : null;
      router.replace(target?.origin === window.location.origin && canAccessRoute(role, target.pathname)
        ? target.href.slice(target.origin.length) : getRoleConfig(role).homePath);
    } else if (["no_role", "pending_access", "missing_profile"].includes(accessStatus)) {
      router.replace(next === "/onboarding" && accessStatus === "no_role" ? next : "/pending-access");
    }
  }, [accessStatus, isAuthenticated, isLoading, role, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setError(null);
    const errors: typeof fieldErrors = {};
    try { accountEmail(email); } catch (error) { errors.email = getFriendlyAuthError(error); }
    try { loginPassword(password); } catch (error) { errors.password = getFriendlyAuthError(error); }
    setFieldErrors(errors);
    if (errors.email || errors.password) {
      (event.currentTarget.elements.namedItem(errors.email ? "email" : "password") as HTMLInputElement).focus();
      return;
    }
    submitting.current = true;
    setIsSubmitting(true);

    try {
      await signIn(email, password);
    } catch (signInError) {
      setPassword("");
      setError(getFriendlyAuthError(signInError));
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  if (isAuthenticated) {
    return isLoading || role || ["no_role", "pending_access", "missing_profile"].includes(accessStatus)
      ? <AuthLoadingState /> : <AccountState />;
  }

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <PublicHeader />
      <main className="mx-auto grid max-w-5xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
        <section className="space-y-5">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">
            <LogIn className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-3">
            <h1 className="text-3xl font-semibold tracking-normal text-[var(--foreground)]">
              Sign in to TasteTrack
            </h1>
            <p className="text-sm leading-6 text-[var(--muted-foreground)]">
              Use your email and password to open your TasteTrack workspace.
            </p>
          </div>
        </section>
        <Card className="w-full">
          <CardHeader>
            <CardTitle>Welcome back</CardTitle>
            <CardDescription>
              Enter your account details below.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit} noValidate aria-busy={isSubmitting}>
              <AuthField label="Email" name="email" error={fieldErrors.email} disabled={isSubmitting}
                  autoComplete="email"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="owner@example.com"
                  required
                  type="email"
                  value={email}
              />
              <AuthField label="Password" name="password" error={fieldErrors.password} disabled={isSubmitting}
                  autoComplete="current-password"
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  required
                  type="password"
                  value={password}
              />
              <Link href="/forgot-password" className="inline-block text-sm font-medium text-red-800 underline">Forgot password?</Link>
              {error ? (
                <p role="alert" className="rounded-md border border-red-100 bg-[var(--primary-soft)] px-3 py-2 text-sm text-[var(--danger)]">
                  {error}
                </p>
              ) : null}
              <button
                className={buttonStyles({ className: "w-full" })}
                disabled={isSubmitting || isLoading}
                type="submit"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                {isSubmitting ? "Signing in..." : "Sign In"}
              </button>
            </form>
            <p className="mt-5 text-center text-sm text-[var(--muted-foreground)]">
              New to TasteTrack?{" "}
              <Link className="font-medium text-[var(--foreground)] hover:text-[var(--primary)]" href="/register">
                Register
              </Link>
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
