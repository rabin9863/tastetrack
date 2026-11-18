"use client";

import { useCallback } from "react";
import { Button } from "@/components/ui/Button";
import { useCorePage } from "@/hooks/useCorePage";
import { listCategories } from "@/services/categoryService";
import type { CoreCursor } from "@/services/coreFirestore";
import type { Category } from "@/types/coreDomain";
import { SelectField } from "./Fields";

export function CategoryPicker({ cafeId, current, onChange, required }: {
  cafeId: string; current: Pick<Category, "id" | "name"> | null;
  onChange: (category: Category | null) => void; required?: boolean;
}) {
  const read = useCallback((cursor: CoreCursor | null) => listCategories(cafeId, cursor), [cafeId]);
  const list = useCorePage(cafeId, read);
  const categories = list.data?.rows ?? [];
  const offPage = current && !categories.some((category) => category.id === current.id) ? [current] : [];

  return (
    <div className="min-w-0 space-y-1">
      <SelectField label="Category" name="categoryId" value={current?.id ?? ""} required={required}
        options={[
          { value: "", label: required ? "Select category" : "All categories" },
          ...[...offPage, ...categories].map(({ id, name }) => ({ value: id, label: name })),
        ]}
        onChange={(event) => onChange(categories.find(({ id }) => id === event.target.value) ?? null)} />
      {list.status === "loading" && <span className="text-xs text-slate-600" role="status">Loading categories…</span>}
      {list.status === "error" && <Button size="sm" variant="ghost" onClick={list.retry}>Retry categories</Button>}
      {(list.previous || list.next) && (
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <Button size="sm" variant="ghost" onClick={list.previous} disabled={!list.previous}>Previous categories</Button>
          <Button size="sm" variant="ghost" onClick={list.next} disabled={!list.next}>More categories</Button>
        </div>
      )}
    </div>
  );
}
