"use client";

import { Building2 } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";

export default function BranchesPage() {
  const branches = useCafeWorkspace()?.branches ?? [];
  return (
    <>
      <PageHeader title="Branches" description="Locations registered to your cafe workspace." />
      {branches.length ? (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-5">
          {branches.map((branch) => (
            <li key={branch.id} className="flex items-center justify-between gap-4 py-4 text-sm">
              <div className="flex items-center gap-3"><Building2 className="size-5 text-red-700" aria-hidden="true" /><span className="font-semibold">{branch.name}</span></div>
              <span className="capitalize text-slate-600">{branch.isPrimary ? "Primary · " : ""}{branch.status}</span>
            </li>
          ))}
        </ul>
      ) : <EmptyState icon={Building2} title="No branches" description="Locations will appear here after they are added." />}
    </>
  );
}
