"use client";

import { Coffee, Search } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { useCorePage } from "@/hooks/useCorePage";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { listCategories, readMenuCategories } from "@/services/categoryService";
import type { CoreCursor } from "@/services/coreFirestore";
import { listMenuItems } from "@/services/menuService";
import { salesReadError } from "@/services/sales";
import type { Category, MenuItem } from "@/types/coreDomain";
import { formatSaleNpr } from "@/utils/saleMath";

function MenuPicture({ url }: { url: string | null | undefined }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="grid h-24 place-items-center overflow-hidden bg-stone-100 sm:h-28">
      {url && !failed
        // Cafe-managed HTTPS URLs may belong to any approved provider.
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="h-full w-full object-cover" />
        : <Coffee aria-hidden="true" className="size-7 stroke-[1.35] text-stone-400" />}
    </div>
  );
}

export function PosCatalog({ cafeId, onAdd, cartIds }: { cafeId: string; onAdd: (item: MenuItem) => void; cartIds: Set<string> }) {
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [categoryLabels, setCategoryLabels] = useState<Category[]>([]);
  const readCategories = useCallback(() => listCategories(cafeId), [cafeId]);
  const categories = useWorkspaceRead(readCategories);
  const readMenu = useCallback((cursor: CoreCursor | null) => listMenuItems(cafeId, {
    status: "active", categoryId: category || undefined,
  }, cursor), [cafeId, category]);
  const menu = useCorePage(`${cafeId}/${category}`, readMenu);
  const normalized = search.trim().toLocaleLowerCase();
  const items = menu.data?.rows.filter((item) => item.name.toLocaleLowerCase().includes(normalized)) ?? [];
  const knownCategories = [...(categories.data?.rows ?? []), ...categoryLabels];
  const filteredCategories = knownCategories.filter(({ status }) => status === "active");
  const missingCategoryIds = useMemo(() => {
    if (!menu.data || !categories.data) return [];
    const knownIds = new Set([...categories.data.rows, ...categoryLabels].map(({ id }) => id));
    return [...new Set(menu.data.rows.map(({ categoryId }) => categoryId))].filter((id) => !knownIds.has(id));
  }, [categories.data, categoryLabels, menu.data]);
  const readLabels = useCallback(() => readMenuCategories(cafeId, missingCategoryIds), [cafeId, missingCategoryIds]);
  const extraLabels = useWorkspaceRead(readLabels);
  const labels = new Map([...knownCategories, ...(extraLabels.data ?? [])].map(({ id, name }) => [id, name]));
  const [categoryCursor, setCategoryCursor] = useState<CoreCursor | null | undefined>(undefined);
  const moreCategories = categoryCursor === undefined ? categories.data?.next : categoryCursor;
  const [categoryPending, setCategoryPending] = useState(false);
  const [categoryError, setCategoryError] = useState("");

  async function loadMoreCategories() {
    if (!moreCategories || categoryPending) return;
    setCategoryPending(true);
    setCategoryError("");
    try {
      const page = await listCategories(cafeId, moreCategories);
      setCategoryLabels((previous) => [...previous, ...page.rows]);
      setCategoryCursor(page.next);
    } catch (error) {
      setCategoryError(salesReadError(error, "More categories couldn’t be loaded. Try again."));
    } finally {
      setCategoryPending(false);
    }
  }

  return (
    <section aria-label="Menu" className="min-w-0 space-y-4">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-slate-500" aria-hidden="true" />
          <Input aria-label="Search menu" type="search" placeholder="Search menu items" value={search}
            className="pl-9" onChange={(event) => setSearch(event.target.value)} />
        </div>
        <Button variant="outline" className="h-11 shrink-0" onClick={() => menu.refresh(true)}>Refresh menu</Button>
      </div>
      <div className="flex flex-wrap gap-2" aria-label="Categories">
        {[{ id: "", name: "All" }, ...filteredCategories].map(({ id, name }) => (
          <Button key={id} size="md" variant={category === id ? "primary" : "outline"}
            onClick={() => setCategory(id)} aria-pressed={category === id}>{name}</Button>
        ))}
        {moreCategories && <Button variant="ghost" disabled={categoryPending} onClick={() => void loadMoreCategories()}>More categories</Button>}
        {categories.status === "error" && <Button variant="outline" onClick={categories.retry}>Retry categories</Button>}
      </div>
      {categoryError && <p role="alert" className="text-sm text-red-800">{categoryError}</p>}
      {menu.status === "loading" && (
        <div role="status" aria-label="Loading menu" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => <div key={index} className="h-40 animate-pulse rounded-lg border border-stone-200 bg-stone-100" />)}
        </div>
      )}
      {menu.status === "error" && <EmptyState title="Menu unavailable" icon={Coffee}
        description={salesReadError(menu.error, "Active menu items couldn’t be loaded. Try refreshing.")}
        action={<Button onClick={() => menu.refresh()}>Retry menu</Button>} />}
      {menu.status === "ready" && (items.length === 0
        ? <EmptyState icon={Coffee} title={normalized ? "No matching items on this page." : "No active menu items."}
          description={normalized ? "Try another name, category, or menu page." : "Items appear here when they’re marked active in Menu."} />
        : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
          {items.map((item) => (
            <button type="button" key={item.id} onClick={() => onAdd(item)}
              aria-label={`Add ${item.name} to cart`}
              className="group overflow-hidden rounded-lg border border-slate-200 bg-white text-left transition hover:border-red-400 focus-visible:outline-2 focus-visible:outline-red-600">
              <MenuPicture key={item.imageUrl ?? ""} url={item.imageUrl} />
              <div className="space-y-1 p-3">
                <p className="truncate text-xs text-slate-600">{labels.get(item.categoryId) ?? "Menu"}</p>
                <p className="break-words font-semibold leading-tight text-slate-950">{item.name}</p>
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <p className="text-sm font-semibold text-red-800">{formatSaleNpr(item.sellingPriceNpr)}</p>
                  <span className="text-xs text-emerald-800">{cartIds.has(item.id) ? "In cart" : "Available"}</span>
                </div>
              </div>
            </button>
          ))}
        </div>)}
      {(menu.next || menu.previous) && (
        <div className="flex items-center justify-between gap-2">
          <Button variant="outline" onClick={menu.previous} disabled={!menu.previous}>Previous items</Button>
          <span className="text-sm text-slate-600">Page {menu.page}</span>
          <Button variant="outline" onClick={menu.next} disabled={!menu.next}>More items</Button>
        </div>
      )}
    </section>
  );
}
