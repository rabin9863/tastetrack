import Link from "next/link";
import { ChartNoAxesCombined } from "lucide-react";
import { buttonStyles } from "@/components/ui/Button";

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-[color:var(--border)] bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link className="flex items-center gap-3" href="/">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--primary)] text-white">
            <ChartNoAxesCombined className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold text-[var(--foreground)]">TasteTrack</span>
        </Link>
        <nav className="hidden items-center gap-7 text-sm font-medium text-[var(--muted-foreground)] lg:flex">
          <Link className="hover:text-[var(--foreground)]" href="/features">
            Product
          </Link>
          <Link className="hover:text-[var(--foreground)]" href="/features#analytics">
            Analytics
          </Link>
          <Link className="hover:text-[var(--foreground)]" href="/pricing">
            Pricing
          </Link>
          <Link className="hover:text-[var(--foreground)]" href="/#how-it-works">
            How It Works
          </Link>
        </nav>
        <div className="hidden items-center gap-2 sm:flex">
          <Link className={buttonStyles({ variant: "ghost", size: "sm" })} href="/login">
            Login
          </Link>
          <Link className={buttonStyles({ variant: "outline", size: "sm" })} href="/demo">
            Explore Demo
          </Link>
          <Link className={buttonStyles({ size: "sm" })} href="/register">
            Start Free Trial
          </Link>
        </div>
        <Link className={buttonStyles({ variant: "outline", size: "sm", className: "sm:hidden" })} href="/demo">
          Demo
        </Link>
      </div>
    </header>
  );
}
