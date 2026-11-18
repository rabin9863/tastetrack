"use client";

import Link from "next/link";
import { Armchair, ArrowRight, ShoppingBag } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";

const modes = [
  { title: "Dine In", description: "Select a table to start or reopen an order.", href: "/tables", icon: Armchair },
  { title: "Takeaway", description: "Start an order for pickup.", href: "/takeaway/new", icon: ShoppingBag },
];

export default function PointOfSalePage() {
  const workspace = useCafeWorkspace();
  return <>
    <PageHeader title="Point of sale" description={workspace?.activeBranch?.name} />
    <div className="grid gap-3 sm:grid-cols-2">
      {modes.map(({ title, description, href, icon: Icon }) => (
        <Link key={href} href={href} className="group flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-red-400">
          <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-red-50 text-red-700">
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-slate-950">{title}</span>
            <span className="mt-1 block text-sm text-slate-600">{description}</span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-slate-500 group-hover:text-red-700" aria-hidden="true" />
        </Link>
      ))}
    </div>
  </>;
}
