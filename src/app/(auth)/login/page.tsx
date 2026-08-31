import Link from "next/link";
import { LogIn, Smartphone } from "lucide-react";
import { buttonStyles } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PublicHeader } from "@/components/layout/PublicHeader";

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-[var(--background)]">
      <PublicHeader />
      <main className="mx-auto grid max-w-5xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
        <section className="space-y-5">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">
            <Smartphone className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-3">
            <h1 className="text-3xl font-semibold tracking-normal text-[var(--foreground)]">
              Sign in to TasteTrack
            </h1>
            <p className="text-sm leading-6 text-[var(--muted-foreground)]">
              Phone-based access is prepared visually for Nepal-focused onboarding.
              Production authentication and OTP verification will be implemented later.
            </p>
          </div>
        </section>
        <Card className="w-full">
          <CardHeader>
            <CardTitle>Login</CardTitle>
            <CardDescription>
              Authentication interface placeholder. No SMS verification is active yet.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4">
              <label className="block space-y-2 text-sm font-medium text-[var(--foreground)]">
                <span>Phone Number</span>
                <Input autoComplete="tel" placeholder="+977 98XXXXXXXX" type="tel" />
              </label>
              <label className="block space-y-2 text-sm font-medium text-[var(--foreground)]">
                <span>Email</span>
                <Input autoComplete="email" placeholder="owner@example.com" type="email" />
              </label>
              <label className="block space-y-2 text-sm font-medium text-[var(--foreground)]">
                <span>Password</span>
                <Input autoComplete="current-password" placeholder="••••••••" type="password" />
              </label>
              <button className={buttonStyles({ className: "w-full" })} type="button">
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Login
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
