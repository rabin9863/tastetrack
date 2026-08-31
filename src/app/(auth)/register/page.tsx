import Link from "next/link";
import { ArrowRight, Building2 } from "lucide-react";
import { buttonStyles } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PublicHeader } from "@/components/layout/PublicHeader";

export default function RegisterPage() {
  return (
    <div className="min-h-screen bg-[var(--background)]">
      <PublicHeader />
      <main className="mx-auto grid max-w-5xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
        <section className="space-y-5">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">
            <Building2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-3">
            <h1 className="text-3xl font-semibold tracking-normal text-[var(--foreground)]">
              Start setting up your cafe workspace
            </h1>
            <p className="text-sm leading-6 text-[var(--muted-foreground)]">
              This registration interface prepares for cafe owner onboarding. Firebase
              Auth and phone OTP will be connected in a later milestone.
            </p>
          </div>
        </section>
        <Card className="w-full">
          <CardHeader>
            <CardTitle>Register</CardTitle>
            <CardDescription>
              Signup UI placeholder for future phone-number-based registration.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4">
              <label className="block space-y-2 text-sm font-medium text-[var(--foreground)]">
                <span>Name</span>
                <Input autoComplete="name" placeholder="Cafe Owner" type="text" />
              </label>
              <label className="block space-y-2 text-sm font-medium text-[var(--foreground)]">
                <span>Phone Number</span>
                <Input autoComplete="tel" placeholder="+977 98XXXXXXXX" type="tel" />
              </label>
              <label className="block space-y-2 text-sm font-medium text-[var(--foreground)]">
                <span>Cafe Name</span>
                <Input autoComplete="organization" placeholder="Your Cafe Name" type="text" />
              </label>
              <label className="block space-y-2 text-sm font-medium text-[var(--foreground)]">
                <span>Email</span>
                <Input autoComplete="email" placeholder="owner@example.com" type="email" />
              </label>
              <label className="block space-y-2 text-sm font-medium text-[var(--foreground)]">
                <span>Password</span>
                <Input autoComplete="new-password" placeholder="••••••••" type="password" />
              </label>
              <button className={buttonStyles({ className: "w-full" })} type="button">
                Start Free Trial
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
            <p className="mt-5 text-center text-sm text-[var(--muted-foreground)]">
              Already registered?{" "}
              <Link className="font-medium text-[var(--foreground)] hover:text-[var(--primary)]" href="/login">
                Login
              </Link>
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
