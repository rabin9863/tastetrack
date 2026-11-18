"use client";

import Link from "next/link";
import { useState } from "react";
import { CircleAlert, LockKeyhole, WifiOff } from "lucide-react";
import { Button, buttonStyles } from "@/components/ui/Button";

interface ApplicationStateProps {
  title: string;
  description: string;
  kind?: "error" | "access" | "network";
  onRetry?: () => void;
  onSignOut?: () => Promise<void>;
  children?: React.ReactNode;
}

export function ApplicationState({
  title, description, kind = "access", onRetry, onSignOut, children,
}: ApplicationStateProps) {
  const [signOutError, setSignOutError] = useState(false);
  const Icon = kind === "network" ? WifiOff : kind === "error" ? CircleAlert : LockKeyhole;
  return (
    <section className="mx-auto my-10 w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-10">
      <div className="mx-auto grid size-12 place-items-center rounded-xl bg-red-50 text-red-700">
        <Icon className="size-5" aria-hidden="true" />
      </div>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-slate-950">{title}</h1>
      <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-600">{description}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {children}
        {onRetry && <Button onClick={onRetry}>Retry</Button>}
        <Link href="/" className={buttonStyles({ variant: "outline" })}>Return home</Link>
        {onSignOut && (
          <Button variant="outline" onClick={() => {
            setSignOutError(false);
            void onSignOut().catch(() => setSignOutError(true));
          }}>Sign out</Button>
        )}
      </div>
      {signOutError && <p role="alert" className="mt-3 text-sm text-red-700">Unable to sign out. Please try again.</p>}
    </section>
  );
}
