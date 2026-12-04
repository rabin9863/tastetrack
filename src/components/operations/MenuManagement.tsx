"use client";

import { useCallback, useState } from "react";
import { Plus } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { useCorePage } from "@/hooks/useCorePage";
import { readMenuCategories } from "@/services/categoryService";
import type { CoreCursor } from "@/services/coreFirestore";
import { createMenuItem, listMenuItems, setMenuItemStatus, updateMenuItem } from "@/services/menuService";
import type { Category, MenuItem, MenuItemStatus } from "@/types/coreDomain";
import { CategoryPicker } from "./CategoryPicker";
import { fieldNumber, fieldText, SelectField, statusLabels, statusOptions, TextAreaField, TextField } from "./Fields";
import { MenuRecipeEditor } from "./MenuRecipeEditor";
import { OperationEditor } from "./OperationEditor";
import { formatNpr, OperationsList, OperationNotice, RecordBadge, searchPage } from "./OperationsList";

const menuStatusOptions = [...statusOptions, { value: "out_of_stock", label: statusLabels.out_of_stock }];
type MenuEditor = { action: "create" } | { action: "edit"; item: MenuItem; category?: Category }
  | { action: "recipe"; item: MenuItem } | { action: "status"; item: MenuItem; status: MenuItemStatus };

function ItemEditor({ cafeId, item, category, onClose, onSuccess }: {
  cafeId: string; item?: MenuItem; category?: Category; onClose: () => void; onSuccess: () => void;
}) {
  const [selected, setSelected] = useState<Pick<Category, "id" | "name"> | null>(
    category ?? (item ? { id: item.categoryId, name: "Current category" } : null),
  );
  return (
    <OperationEditor title={item ? "Edit menu item" : "New menu item"} submitLabel={item ? "Save changes" : "Create item"}
      onClose={onClose} onSuccess={onSuccess} onSave={async (form) => {
        const input = {
          name: fieldText(form, "name"), categoryId: fieldText(form, "categoryId"),
          sellingPriceNpr: fieldNumber(form, "price") ?? Number.NaN, estimatedCostNpr: fieldNumber(form, "cost"),
          sku: fieldText(form, "sku"), description: fieldText(form, "description"),
          imageUrl: fieldText(form, "imageUrl"), status: fieldText(form, "status") as MenuItemStatus,
          trackInventory: form.has("trackInventory"),
        };
        return item ? updateMenuItem(cafeId, item.id, input) : createMenuItem(cafeId, input);
      }}>
      <TextField label="Item name" name="name" required maxLength={100} defaultValue={item?.name} />
      <CategoryPicker cafeId={cafeId} current={selected} onChange={setSelected} required />
      <TextField label="Selling price (NPR)" name="price" type="number" min="0" step="0.01" required defaultValue={item?.sellingPriceNpr} />
      <TextField label="Direct estimated cost (NPR)" name="cost" type="number" min="0" step="0.01" defaultValue={item?.estimatedCostNpr ?? ""} />
      <TextField label="SKU" name="sku" maxLength={60} defaultValue={item?.sku ?? ""} />
      <SelectField label="Status" name="status" options={menuStatusOptions} defaultValue={item?.status ?? "active"} />
      <TextAreaField label="Description" name="description" maxLength={500} defaultValue={item?.description ?? ""} />
      <TextField label="Image URL (optional)" type="url" name="imageUrl" placeholder="https://" maxLength={2048} defaultValue={item?.imageUrl ?? ""} wide />
      <label className="flex items-center gap-2 text-sm font-medium text-slate-800 sm:col-span-2">
        <input type="checkbox" name="trackInventory" className="size-4 accent-red-700" defaultChecked={item?.trackInventory} /> Track inventory
      </label>
    </OperationEditor>
  );
}

export function MenuManagement({ cafeId, canManage }: { cafeId: string; canManage: boolean }) {
  const [editor, setEditor] = useState<MenuEditor | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<Category | null>(null);
  const [status, setStatus] = useState<MenuItemStatus | "">("");
  const [notice, setNotice] = useState("");
  const categoryId = category?.id;
  const read = useCallback(async (cursor: CoreCursor | null) => {
    const page = await listMenuItems(cafeId, { categoryId, status: status || undefined }, cursor);
    const categories = await readMenuCategories(cafeId, page.rows.map((row) => row.categoryId));
    return { ...page, categories: new Map(categories.map((entry) => [entry.id, entry])) };
  }, [cafeId, categoryId, status]);
  const list = useCorePage(JSON.stringify([cafeId, categoryId, status]), read);
  const rows = searchPage(list.data?.rows ?? [], search, ({ name, sku }) => [name, sku]);
  const createButton = canManage && <Button onClick={() => setEditor({ action: "create" })}><Plus className="size-4" /> Create item</Button>;

  function saved() {
    setNotice("Menu item saved.");
    list.refresh(editor?.action === "create");
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid flex-1 gap-3 sm:grid-cols-3">
          <TextField label="Search this page" type="search" value={search} placeholder="Name or SKU" onChange={(event) => setSearch(event.target.value)} />
          <CategoryPicker cafeId={cafeId} current={category} onChange={setCategory} />
          <SelectField label="Status" value={status} onChange={(event) => setStatus(event.target.value as MenuItemStatus | "")}
            options={[{ value: "", label: "All statuses" }, ...menuStatusOptions]} />
        </div>
        <div className="sm:pt-6">{createButton}</div>
      </div>
      <OperationNotice message={notice} />
      <OperationsList<MenuItem> {...list} title="Menu items" rows={rows}
        emptyTitle={search || status || categoryId ? "No matching menu items" : "No menu items yet"}
        emptyDescription={search ? "Search covers this page. Try a different term or browse the other pages."
          : status || categoryId ? "Change the category or status filter to see other items." : "Add your first item to an existing menu category."}
        emptyAction={!search && !status && !categoryId && createButton}
        columns={[
          { label: "Item", cell: (row) => <div className="flex items-center gap-3">
            <Avatar name={row.name} className="size-8" /><div>{row.name}{row.sku && <span className="block text-xs font-normal text-slate-500">{row.sku}</span>}</div>
          </div> },
          { label: "Category", cell: (row) => list.data?.categories.get(row.categoryId)?.name ?? "—" },
          { label: "Price", cell: (row) => formatNpr(row.sellingPriceNpr) },
          ...(canManage ? [
            { label: "Direct est. cost", cell: (row: MenuItem) => formatNpr(row.estimatedCostNpr) },
          ] : []),
          { label: "Status", cell: (row) => <RecordBadge status={row.status} /> },
          { label: "Tracking", cell: (row) => row.trackInventory ? "On" : "Off" },
          ...(canManage ? [{ label: "Actions", cell: (row: MenuItem) => <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => setEditor({ action: "edit", item: row, category: list.data?.categories.get(row.categoryId) })}>Edit</Button>
            <Button size="sm" variant="ghost" onClick={() => setEditor({ action: "recipe", item: row })}>Recipe</Button>
            {row.status !== "active" && <Button size="sm" variant="outline"
              onClick={() => setEditor({ action: "status", item: row, status: "active" })}>Activate</Button>}
            {row.status !== "inactive" && <Button size="sm" variant="outline"
              onClick={() => setEditor({ action: "status", item: row, status: "inactive" })}>Deactivate</Button>}
            {row.status === "active" && <Button size="sm" variant="outline" onClick={() => setEditor({ action: "status", item: row, status: "out_of_stock" })}>Mark out of stock</Button>}
          </div> }] : []),
        ]} />
      {editor?.action === "recipe" && <MenuRecipeEditor cafeId={cafeId} item={editor.item} onClose={() => setEditor(null)} onSuccess={saved} />}
      {editor?.action === "status" && <OperationEditor title={`Set item to ${statusLabels[editor.status].toLowerCase()}`}
        description={editor.status === "inactive" ? `${editor.item.name} will be hidden from new orders. Sales history will be preserved.` : editor.item.name}
        destructive={editor.status === "inactive"} onClose={() => setEditor(null)} onSuccess={saved}
        onSave={async () => setMenuItemStatus(cafeId, editor.item.id, editor.status)} />}
      {(editor?.action === "edit" || editor?.action === "create") && <ItemEditor cafeId={cafeId}
        item={editor.action === "edit" ? editor.item : undefined} category={editor.action === "edit" ? editor.category : category ?? undefined}
        onClose={() => setEditor(null)} onSuccess={saved} />}
    </>
  );
}
