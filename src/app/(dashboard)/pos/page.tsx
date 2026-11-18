"use client";

import Link from "next/link";
import { ArrowUpRight, ReceiptText, ShoppingBag, Users } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";

const actions = [
  { title: "Orders", href: "/orders", icon: ShoppingBag },
  { title: "Bills", href: "/bills", icon: ReceiptText },
  { title: "Customer lookup", href: "/customers", icon: Users },
];

export default function PointOfSalePage() {
  const branch = useCafeWorkspace()?.activeBranch;
  return (
    <>
      <PageHeader title="Point of sale" description={branch?.name ?? "No assigned branch"} actions={
        <button type="button" disabled className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-500">New order</button>
      } />
      <div className="grid gap-3 sm:grid-cols-3">
        {actions.map(({ title, href, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 font-semibold hover:border-red-300">
            <Icon className="size-5 text-red-700" aria-hidden="true" />{title}<ArrowUpRight className="ml-auto size-4 text-slate-500" aria-hidden="true" />
          </Link>
        ))}
      </div>
      <EmptyState icon={ShoppingBag} title="No orders yet" description="The shift overview will show current orders once order entry is available." />
    </>
  );
}
