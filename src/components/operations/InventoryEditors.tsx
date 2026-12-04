"use client";

import { useCallback, useRef } from "react";
import { Button } from "@/components/ui/Button";
import { useCorePage } from "@/hooks/useCorePage";
import { formatDate } from "@/services/cafeService";
import type { CoreCursor } from "@/services/coreFirestore";
import { createInventoryItem, listInventoryTransactions, recordInventoryTransaction, updateInventoryItem } from "@/services/inventoryService";
import { inventoryUnits, type InventoryItem, type InventoryTransaction, type InventoryUnit, type MovementType, type RecordStatus } from "@/types/coreDomain";
import { quantityScale } from "@/utils/coreValidation";
import { fieldNumber, fieldText, SelectField, statusOptions, TextAreaField, TextField } from "./Fields";
import { OperationDialog, OperationEditor } from "./OperationEditor";
import { formatNpr, OperationsList } from "./OperationsList";

export const movementLabels: Record<MovementType, string> = {
  purchase: "Record purchase", usage: "Record usage", waste: "Record waste", adjustment: "Adjust stock",
};

const quantityFormat = new Intl.NumberFormat("en-NP", { maximumFractionDigits: 3 });
export function formatStock(quantityMilli: number) {
  return quantityFormat.format(quantityMilli / quantityScale);
}

export function InventoryItemEditor({ cafeId, branch, item, uid, onClose, onSuccess }: {
  cafeId: string; branch?: { id: string; name: string }; item?: InventoryItem; uid: string;
  onClose: () => void; onSuccess: () => void;
}) {
  const mutationId = useRef<string | null>(null);
  return <OperationEditor title={item ? "Edit inventory item" : "Add inventory item"}
    submitLabel={item ? "Save changes" : "Create inventory item"} onClose={onClose} onSuccess={onSuccess}
    onSave={async (form) => {
      const input = {
        name: fieldText(form, "name"), sku: fieldText(form, "sku"), reorderLevel: fieldNumber(form, "reorder"),
        estimatedUnitCostNpr: fieldNumber(form, "cost"), status: fieldText(form, "status") as RecordStatus,
      };
      return item ? updateInventoryItem(cafeId, item.id, input)
        : createInventoryItem(cafeId, { ...input, unit: fieldText(form, "unit") as InventoryUnit },
          branch ? { branchId: branch.id, quantity: fieldNumber(form, "opening") ?? 0, uid,
            mutationId: mutationId.current ??= crypto.randomUUID() } : undefined);
    }}>
    <TextField label="Item name" name="name" required maxLength={100} defaultValue={item?.name} />
    <TextField label="SKU" name="sku" maxLength={60} defaultValue={item?.sku ?? ""} />
    <SelectField label="Unit" name="unit" disabled={Boolean(item)}
      options={inventoryUnits.map((unit) => ({ value: unit, label: unit }))} defaultValue={item?.unit ?? "kg"} />
    <SelectField label="Status" name="status" options={statusOptions} defaultValue={item?.status ?? "active"} />
    <TextField label="Reorder level" name="reorder" type="number" min="0" step="0.001" defaultValue={item?.reorderLevel ?? ""} />
    <TextField label="Estimated unit cost (NPR)" name="cost" type="number" min="0" step="0.01" defaultValue={item?.estimatedUnitCostNpr ?? ""} />
    {!item && branch && <TextField label={`Opening stock at ${branch.name} (optional)`} name="opening" type="number" min="0" step="0.001" wide />}
    {item && <p className="text-xs text-slate-600 sm:col-span-2">Stock balances change through recorded movements. The unit stays fixed for ledger consistency.</p>}
  </OperationEditor>;
}

export function StockMovementEditor({ cafeId, branch, item, uid, type, current, onClose, onSuccess }: {
  cafeId: string; branch: { id: string; name: string }; item: InventoryItem; uid: string; type: MovementType; current: number;
  onClose: () => void; onSuccess: () => void;
}) {
  const adjustment = type === "adjustment";
  const mutationId = useRef<string | null>(null);
  return <OperationEditor title={movementLabels[type]}
    description={`${item.name} · ${branch.name} · Current stock ${formatStock(current)} ${item.unit}`}
    submitLabel="Save movement" onClose={onClose} onSuccess={onSuccess}
    onSave={async (form) => recordInventoryTransaction({ cafeId, branchId: branch.id, inventoryItemId: item.id }, uid, {
      type, quantity: fieldNumber(form, "quantity") ?? Number.NaN,
      unitCostNpr: fieldNumber(form, "cost"), reason: fieldText(form, "reason"),
    }, mutationId.current ??= crypto.randomUUID())}>
    <TextField label={adjustment ? `Counted balance (${item.unit})` : `Quantity (${item.unit})`}
      type="number" name="quantity" min={adjustment ? "0" : "0.001"} step="0.001" required />
    <TextField label="Unit cost (NPR)" name="cost" type="number" min="0" step="0.01" />
    <TextAreaField label={adjustment ? "Adjustment reason" : "Reason (optional)"} name="reason" required={adjustment} maxLength={500} />
  </OperationEditor>;
}

export function InventoryHistory({ cafeId, branch, item, onClose }: {
  cafeId: string; branch: { id: string; name: string }; item: InventoryItem; onClose: () => void;
}) {
  const branchId = branch.id;
  const itemId = item.id;
  const read = useCallback((cursor: CoreCursor | null) => listInventoryTransactions(cafeId, branchId, itemId, cursor), [cafeId, branchId, itemId]);
  const list = useCorePage(JSON.stringify([cafeId, branchId, itemId]), read);
  return (
    <OperationDialog title="Stock movements" description={`${item.name} · ${branch.name}`} onClose={onClose}>
      <div className="space-y-4 p-5 sm:p-7">
        <OperationsList<InventoryTransaction> {...list} rows={list.data?.rows ?? []} title="Stock movements"
          emptyTitle="No movements recorded" emptyDescription="Recorded purchases, usage, waste, and adjustments will appear here."
          columns={[
            { label: "Movement", cell: (row) => <span className="capitalize">{row.type}</span> },
            { label: "Quantity", cell: (row) => `${row.type === "adjustment" ? row.analyticsOnly ? (row.quantityDeltaMilli ?? 0) < 0 ? "−" : "+" : "Set to " : row.type === "purchase" ? "+" : "−"}${formatStock(row.quantityMilli)} ${item.unit}` },
            { label: "Date", cell: (row) => formatDate(row.occurredAt) },
            { label: "Unit cost", cell: (row) => formatNpr(row.unitCostNpr) },
            { label: "Reason", cell: (row) => <span className="block max-w-56 truncate" title={row.reason ?? undefined}>{row.reason || "—"}</span> },
          ]} />
        <div className="flex justify-end"><Button variant="outline" onClick={onClose}>Close</Button></div>
      </div>
    </OperationDialog>
  );
}
