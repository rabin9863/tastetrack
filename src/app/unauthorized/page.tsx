"use client";

import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { buttonStyles, Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { getRoleConfig } from "@/config/roles";
import { useAuth } from "@/providers/AuthProvider";

export default function UnauthorizedPage() {
  const { role, signOut } = useAuth();
  const homePath = role ? getRoleConfig(role).homePath : "/login";

  async function handleSignOut() {
    await signOut();
  }

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <PublicHeader />
      <main className="mx-auto flex max-w-xl px-4 py-16 sm:px-6">
        <Card className="w-full">
          <CardContent className="p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-5 text-2xl font-semibold text-[var(--foreground)]">
              You don&apos;t have access to this area.
            </h1>
            <p className="mt-3 text-sm leading-6 text-[var(--muted-foreground)]">
              TasteTrack access is based on your assigned platform role, cafe
              membership, or customer relationship.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link className={buttonStyles()} href={homePath}>
                Return to dashboard
              </Link>
              <Button variant="outline" onClick={handleSignOut}>
                Sign out
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
