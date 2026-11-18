"use client";

import Link from "next/link";
import { ArrowUpRight, Coffee, Gift, ReceiptText, ShoppingBag, WalletCards } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { useAuth } from "@/providers/AuthProvider";

const destinations = [
  { title: "Bills", href: "/customer/bills", icon: ReceiptText },
  { title: "Spending", href: "/customer/spending", icon: WalletCards },
  { title: "Rewards", href: "/customer/rewards", icon: Gift },
];

export default function CustomerDashboardPage() {
  const { profile } = useAuth();
  return (
    <>
      <section className="rounded-[1.5rem] border border-red-100 bg-gradient-to-br from-rose-50 to-white p-6 sm:p-9">
        <div className="grid size-11 place-items-center rounded-xl bg-white text-red-700 shadow-sm"><Coffee className="size-5" aria-hidden="true" /></div>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-950">Welcome{profile?.displayName ? `, ${profile.displayName}` : ""}</h1>
        <p className="mt-3 text-sm text-slate-600">Your cafe visits, bills, and rewards in one place.</p>
      </section>
      <div className="grid gap-3 sm:grid-cols-3">
        {destinations.map(({ title, href, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 font-semibold hover:border-red-300">
            <Icon className="size-5 text-red-700" aria-hidden="true" />{title}<ArrowUpRight className="ml-auto size-4 text-slate-500" aria-hidden="true" />
          </Link>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
        <EmptyState icon={ShoppingBag} title="No recent visits" description="Visits and orders will appear here after activity is recorded at a connected cafe." />
        <EmptyState icon={Coffee} title="Favourite items" description="Your frequently ordered items will appear here after your first visits." />
      </div>
    </>
  );
}
