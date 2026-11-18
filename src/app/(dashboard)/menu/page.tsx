"use client";

import { useState } from "react";
import { CategoryManagement } from "@/components/operations/CategoryManagement";
import { MenuManagement } from "@/components/operations/MenuManagement";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { hasPermission } from "@/config/roles";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";

export default function MenuPage() {
  const cafeId = useCafeWorkspace()?.activeCafe.id;
  const { role } = useAuth();
  const [section, setSection] = useState<"items" | "categories">("items");
  const edit = hasPermission(role, "menu:manage");
  if (!cafeId) return null;

  return (
    <>
      <PageHeader title="Menu" description="Manage categories, prices, availability, and inventory tracking." />
      <div role="group" aria-label="Menu sections" className="inline-flex gap-1 rounded-xl border border-slate-200 bg-white p-1">
        <Button size="sm" variant={section === "items" ? "primary" : "ghost"} aria-pressed={section === "items"} onClick={() => setSection("items")}>Menu items</Button>
        <Button size="sm" variant={section === "categories" ? "primary" : "ghost"} aria-pressed={section === "categories"} onClick={() => setSection("categories")}>Categories</Button>
      </div>
      {section === "items" ? <MenuManagement cafeId={cafeId} canManage={edit} /> : <CategoryManagement cafeId={cafeId} canManage={edit} />}
    </>
  );
}
