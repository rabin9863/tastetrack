"use client";

import { useCallback, useState } from "react";
import { Plus } from "lucide-react";
import { BranchField, SelectField, statusOptions, TextField } from "@/components/operations/Fields";
import { formatStock, InventoryHistory, InventoryItemEditor, movementLabels, StockMovementEditor } from "@/components/operations/InventoryEditors";
import { formatNpr, OperationNotice, OperationsList, searchPage } from "@/components/operations/OperationsList";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { useCorePage } from "@/hooks/useCorePage";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import type { CoreCursor } from "@/services/coreFirestore";
import { listInventoryItems, readBranchStock } from "@/services/inventoryService";
import { movementTypes, type InventoryItem, type MovementType, type RecordStatus } from "@/types/coreDomain";
import { quantityScale } from "@/utils/coreValidation";

type Editor = { action: "create" } | { action: "edit" | "history"; item: InventoryItem }
  | { action: "movement"; item: InventoryItem; type: MovementType };

function StockBadge({ row, stock }: { row: InventoryItem; stock?: number }) {
  if (row.status === "inactive") return <Badge>Inactive</Badge>;
  if (stock === undefined) return <Badge>Choose a branch</Badge>;
  if (stock === 0) return <Badge variant="info">Out of stock</Badge>;
  if (row.reorderLevel != null && stock / quantityScale <= row.reorderLevel) return <Badge variant="warning">Low stock</Badge>;
  return <Badge variant="success">Healthy</Badge>;
}

export default function InventoryPage() {
  const workspace = useCafeWorkspace();
  const cafeId = workspace?.activeCafe.id ?? "";
  const branch = workspace?.activeBranch;
  const branchId = branch?.id;
  const { user } = useAuth();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<RecordStatus | "">("");
  const [notice, setNotice] = useState("");
  const read = useCallback(async (cursor: CoreCursor | null) => {
    const list = await listInventoryItems(cafeId, status || undefined, cursor);
    const balances = branchId ? await readBranchStock(cafeId, branchId, list.rows.map(({ id }) => id)) : [];
    return { ...list, stock: new Map(balances.map(({ inventoryItemId, currentQuantityMilli }) => [inventoryItemId, currentQuantityMilli])) };
  }, [branchId, cafeId, status]);
  const list = useCorePage(JSON.stringify([cafeId, branchId, status]), read);
  const rows = searchPage(list.data?.rows ?? [], search, ({ name, sku }) => [name, sku]);
  const createButton = <Button onClick={() => setEditor({ action: "create" })}><Plus className="size-4" /> Add inventory item</Button>;
  const quantity = (itemId: string) => list.data?.stock.get(itemId) ?? 0;

  function saved() {
    setNotice(editor?.action === "movement" ? "Stock movement recorded." : "Inventory item saved.");
    list.refresh(editor?.action === "create");
  }

  return (
    <>
      <PageHeader title="Inventory" description="Review branch balances and record purchases, usage, waste, and stock counts." actions={createButton} />
      <div className="grid items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <TextField label="Search this page" type="search" placeholder="Name or SKU" value={search} onChange={(event) => setSearch(event.target.value)} />
        <BranchField label="Stock branch" branches={workspace?.branches.filter(({ status }) => status === "active") ?? []}
          emptyLabel={!branch ? "No active branch" : undefined} value={branchId ?? ""}
          onChange={(event) => workspace?.selectBranch(event.target.value)} />
        <SelectField label="Item status" options={[{ value: "", label: "All statuses" }, ...statusOptions]} value={status}
          onChange={(event) => setStatus(event.target.value as RecordStatus | "")} />
      </div>
      <OperationNotice message={notice} />
      <OperationsList<InventoryItem> {...list} title="Inventory items" rows={rows}
        emptyTitle={search || status ? "No matching inventory items" : "No inventory items yet"}
        emptyDescription={search || status ? "Change the filters or browse the other pages." : "Add an item to start tracking stock at your branches."}
        emptyAction={!search && !status && createButton} columns={[
          { label: "Item", cell: (row) => <>{row.name}{row.sku && <span className="block text-xs font-normal text-slate-500">{row.sku}</span>}</> },
          { label: "Branch", cell: () => branch?.name ?? "—" },
          { label: "Current stock", cell: (row) => branch ? <span className="font-semibold tabular-nums">{formatStock(quantity(row.id))}</span> : "—" },
          { label: "Unit", cell: (row) => row.unit },
          { label: "Reorder level", cell: (row) => row.reorderLevel ?? "—" },
          { label: "Est. unit cost", cell: (row) => formatNpr(row.estimatedUnitCostNpr) },
          { label: "Status", cell: (row) => <StockBadge row={row} stock={branch ? quantity(row.id) : undefined} /> },
          { label: "Actions", cell: (row) => <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" onClick={() => setEditor({ action: "edit", item: row })}>Edit</Button>
            {branch && <Button size="sm" variant="ghost" onClick={() => setEditor({ action: "history", item: row })}>History</Button>}
            {branch && row.status === "active" && <select value="" aria-label={`Stock action for ${row.name}`}
              className="h-9 max-w-40 rounded-md border border-slate-200 bg-white px-2 text-sm focus:border-red-500"
              onChange={(event) => {
                const type = movementTypes.find((type) => type === event.target.value);
                if (type) setEditor({ action: "movement", item: row, type });
              }}>
              <option value="">Record movement</option>
              {movementTypes.map((type) => <option value={type} key={type}>{movementLabels[type]}</option>)}
            </select>}
          </div> },
        ]} />
      {user && (editor?.action === "create" || editor?.action === "edit") && <InventoryItemEditor
        cafeId={cafeId} branch={branch ?? undefined} item={editor.action === "edit" ? editor.item : undefined} uid={user.uid}
        onClose={() => setEditor(null)} onSuccess={saved} />}
      {user && branch && editor?.action === "movement" && <StockMovementEditor cafeId={cafeId}
        branch={branch} item={editor.item} uid={user.uid} type={editor.type} current={quantity(editor.item.id)} onClose={() => setEditor(null)} onSuccess={saved} />}
      {branch && editor?.action === "history" && <InventoryHistory cafeId={cafeId}
        branch={branch} item={editor.item} onClose={() => setEditor(null)} />}
    </>
  );
}
