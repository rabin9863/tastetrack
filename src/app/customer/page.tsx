"use client";

import Link from "next/link";
import { ArrowUpRight, Coffee, User } from "lucide-react";
import { useAuth } from "@/providers/AuthProvider";

export default function CustomerDashboardPage() {
  const { profile } = useAuth();
  return (
    <>
      <section className="rounded-[1.5rem] border border-red-100 bg-gradient-to-br from-rose-50 to-white p-6 sm:p-9">
        <div className="grid size-11 place-items-center rounded-xl bg-white text-red-700 shadow-sm"><Coffee className="size-5" aria-hidden="true" /></div>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-950">Welcome{profile?.displayName ? `, ${profile.displayName}` : ""}</h1>
      </section>
      <Link href="/customer/profile" className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 font-semibold hover:border-red-300">
        <User className="size-5 text-red-700" aria-hidden="true" />View profile<ArrowUpRight className="ml-auto size-4 text-slate-500" aria-hidden="true" />
      </Link>
    </>
  );
}
