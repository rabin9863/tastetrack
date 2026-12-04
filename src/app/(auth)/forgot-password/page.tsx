"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { AuthField } from "@/components/auth/AuthField";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { getFriendlyAuthError, requestPasswordReset } from "@/services/authService";
import { accountEmail } from "@/utils/authValidation";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || sent) return;
    setError("");
    setFieldError("");
    let normalizedEmail: string;
    try {
      normalizedEmail = accountEmail(email);
    } catch (error) {
      setFieldError(getFriendlyAuthError(error));
      (event.currentTarget.elements.namedItem("email") as HTMLInputElement).focus();
      return;
    }

    submitting.current = true;
    setBusy(true);
    try {
      await requestPasswordReset(normalizedEmail);
      setSent(true);
    } catch (error) {
      setError(getFriendlyAuthError(error, "The reset request could not be sent. Please try again."));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />
      <main className="mx-auto max-w-md px-4 py-14">
        <Card>
          <CardHeader><h1 className="text-xl font-semibold">Reset your password</h1></CardHeader>
          <CardContent>
            {sent ? <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
              If an account exists for this email, a password reset link has been sent.
            </p> : (
              <form onSubmit={submit} noValidate aria-busy={busy} className="space-y-4">
                <AuthField label="Email" name="email" type="email" autoComplete="email" required maxLength={254}
                  value={email} onChange={(event) => setEmail(event.target.value)} disabled={busy} error={fieldError} />
                {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
                <Button type="submit" disabled={busy} className="w-full">{busy ? "Sending…" : "Send reset link"}</Button>
              </form>
            )}
            <Link href="/login" className="mt-4 inline-block text-sm font-medium text-red-800 underline">Back to Login</Link>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
