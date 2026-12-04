"use client";

import { useCallback, useState } from "react";
import { SelectField, TextField } from "@/components/operations/Fields";
import { OperationDialog, OperationEditor } from "@/components/operations/OperationEditor";
import { formatNpr } from "@/components/operations/OperationsList";
import { Button } from "@/components/ui/Button";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { auth } from "@/lib/firebase/config";
import { submitCoreMutation } from "@/services/coreMutations";
import { inventoryUnits, type InventoryItem, type MenuItem } from "@/types/coreDomain";
import { coreErrorMessage } from "@/utils/coreValidation";
import { estimateMenuCost, type RecipeLine } from "@/utils/menuCost";

type RecipeOption = Pick<InventoryItem, "id" | "name" | "status" | "unit" | "estimatedUnitCostNpr">;

export function MenuRecipeEditor({ cafeId, item, onClose, onSuccess }: {
  cafeId: string; item: MenuItem; onClose: () => void; onSuccess: () => void;
}) {
  const request = useCallback((action: "read" | "save", ingredients?: RecipeLine[]) =>
    submitCoreMutation<{ ingredients: RecipeLine[]; options: RecipeOption[] }>(auth.currentUser?.uid ?? "", "/api/menu/recipe",
      { action, cafeId, menuItemId: item.id, ...(ingredients ? { ingredients } : {}) }), [cafeId, item.id]);
  const state = useWorkspaceRead(useCallback(() => request("read"), [request]));
  const [draft, setDraft] = useState<(RecipeLine & { key: string })[] | null>(null);
  const title = `Recipe for ${item.name}`;

  if (state.status !== "ready") return <OperationDialog title={title} onClose={onClose}>
    <div className="space-y-3 p-5">
      {state.status === "error" ? <>
        <p role="alert" className="text-sm text-red-700">{coreErrorMessage(state.error)}</p>
        <Button variant="outline" onClick={state.retry}>Retry</Button>
      </> : <p role="status" className="text-sm">Loading recipe…</p>}
      <Button variant="outline" onClick={onClose}>Close</Button>
    </div>
  </OperationDialog>;

  const lines = draft ?? state.data.ingredients.map((line, index) => ({ ...line, key: String(index) }));
  const choices = state.data.options;
  const inventory = new Map(choices.map((ingredient) => [ingredient.id, { ...ingredient, cafeId }]));
  const estimate = estimateMenuCost(cafeId, item.estimatedCostNpr, lines, inventory);
  const update = (key: string, changes: Partial<RecipeLine>) =>
    setDraft(lines.map((line) => line.key === key ? { ...line, ...changes } : line));
  return <OperationEditor title={title} onClose={onClose} onSuccess={onSuccess}
    description="Set the quantity needed for one serving using each ingredient’s inventory unit."
    onSave={() => request("save", lines.map(({ inventoryItemId, quantityRequired, unit }) => ({ inventoryItemId, quantityRequired, unit })))}>
    <div className="space-y-3 sm:col-span-2">
      {lines.map((line, index) => <div key={line.key} className="grid grid-cols-2 items-end gap-2 rounded-lg border border-slate-200 p-3">
        <SelectField label={`Ingredient ${index + 1}`} value={line.inventoryItemId} required
          options={[{ value: "", label: "Choose ingredient" }, ...choices.filter(({ id, status }) => status === "active" || id === line.inventoryItemId)
            .map(({ id, name, status }) => ({ value: id, label: status === "active" ? name : `${name} (inactive)` }))]}
          onChange={(event) => {
            const ingredient = inventory.get(event.target.value);
            update(line.key, { inventoryItemId: event.target.value, unit: ingredient?.unit ?? line.unit });
          }} />
        <TextField label="Quantity per serving" type="number" min="0.001" max="1000000" step="0.001" required
          value={line.quantityRequired || ""} onChange={(event) => update(line.key, { quantityRequired: Number(event.target.value) })} />
        <SelectField label="Unit" value={line.unit} options={inventoryUnits.map((unit) => ({ value: unit, label: unit }))}
          onChange={(event) => update(line.key, { unit: event.target.value as RecipeLine["unit"] })} />
        <Button size="sm" variant="outline" onClick={() => setDraft(lines.filter(({ key }) => key !== line.key))}>Remove ingredient {index + 1}</Button>
      </div>)}
      <Button size="sm" variant="outline" disabled={lines.length >= 30 || !choices.some(({ status }) => status === "active")}
        onClick={() => setDraft([...lines, { key: crypto.randomUUID(), inventoryItemId: "", quantityRequired: 0, unit: inventoryUnits[0] }])}>
        Add ingredient
      </Button>
      {!choices.some(({ status }) => status === "active") && <p className="text-sm text-slate-600">Add an active inventory item to configure a recipe.</p>}
      <dl className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm">
        <div className="flex justify-between"><dt>Estimated recipe cost</dt><dd>{formatNpr(estimate.estimatedRecipeCostNpr)}</dd></div>
        <div className="flex justify-between"><dt>Cost used for new sales</dt><dd>{estimate.estimatedUnitCostNpr == null ? "Unknown" : `${formatNpr(estimate.estimatedUnitCostNpr)} (${estimate.costSource})`}</dd></div>
      </dl>
    </div>
  </OperationEditor>;
}
