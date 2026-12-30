"use client";

import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/providers/AuthProvider";
import { checkEmailVerification, getFriendlyAuthError, requestEmailVerification } from "@/services/authService";

export function EmailVerification({ onVerified }: { onVerified?: () => void } = {}) {
  const { user } = useAuth();
  const titleId = useId();
  const running = useRef(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<{ success: boolean; text: string } | null>(null);
  if (!user?.email || (user.emailVerified && !message)) return null;
  const account = user;

  async function verify(action: "resend" | "check") {
    if (running.current) return;
    running.current = true;
    setWorking(true);
    setMessage(null);
    try {
      if (action === "resend") {
        await requestEmailVerification(account);
        setMessage({ success: true, text: "Firebase accepted the verification email request. Check your inbox." });
      } else {
        const verified = await checkEmailVerification(account);
        if (verified) onVerified?.();
        setMessage({ success: true, text: verified ? "Email verified." : "Open the verification link in your email, then check again." });
      }
    } catch (error) {
      setMessage({ success: false, text: getFriendlyAuthError(error, "Email verification is unavailable. Please try again.") });
    } finally {
      running.current = false;
      setWorking(false);
    }
  }

  return <section aria-labelledby={titleId} className="rounded-xl border border-slate-200 bg-white p-4">
    <h2 id={titleId} className="font-semibold">{user.emailVerified ? "Verified email" : "Verify your email"}</h2>
    <p className="mt-1 break-words text-sm text-slate-600">{user.email}</p>
    {!user.emailVerified && <div className="mt-3 flex flex-wrap gap-2">
      <Button type="button" size="sm" variant="outline" disabled={working} onClick={() => void verify("resend")}>Resend verification email</Button>
      <Button type="button" size="sm" variant="outline" disabled={working} onClick={() => void verify("check")}>Check verification</Button>
    </div>}
    {message && <p className={`mt-2 text-sm ${message.success ? "text-slate-700" : "text-red-800"}`}
      role={message.success ? "status" : "alert"}>{message.text}</p>}
  </section>;
}
