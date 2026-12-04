"use client";

import Link from "next/link";
import { Armchair, ArrowRight, Pencil, Plus } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { fieldNumber, fieldText, TextField } from "@/components/operations/Fields";
import { OperationEditor } from "@/components/operations/OperationEditor";
import { PageControls } from "@/components/operations/OperationsList";
import { ApplicationState } from "@/components/ui/ApplicationState";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PanelSkeleton } from "@/components/ui/PanelSkeleton";
import { hasPermission } from "@/config/roles";
import { useCorePage } from "@/hooks/useCorePage";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import type { CoreCursor } from "@/services/coreFirestore";
import { formatSalesDate, salesReadError } from "@/services/sales";
import { listTables, submitTableMutation } from "@/services/tableOperations";
import { tableStatuses, type CafeTable } from "@/types/tableOperations";
import { CoreValidationError } from "@/utils/coreValidation";
import { formatSaleNpr } from "@/utils/saleMath";

type EditAction = { action: "create" } | { action: "edit" | "enable" | "disable"; table: CafeTable };

function TableCard({ table, onAction }: { table: CafeTable; onAction?: (action: EditAction) => void }) {
  const occupied = table.status === "occupied";
  const canOpen = occupied || table.status === "available";
  const summary = table.activeOrderSummary;
  return (
    <article className="flex min-h-48 flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="break-words text-lg font-semibold text-slate-950">{table.name}</h2>
          {(table.code || table.capacity) && <p className="mt-1 text-xs text-slate-600">
            {[table.code, table.capacity && `${table.capacity} seats`].filter(Boolean).join(" · ")}
          </p>}
        </div>
        <Badge variant={occupied ? "warning" : table.status === "available" ? "success" : table.status === "reserved" ? "info" : "neutral"}>
          {tableStatuses[table.status]}
        </Badge>
      </div>
      {occupied && summary && <div className="mt-4 space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm">
          <p className="font-semibold tabular-nums">{formatSaleNpr(summary.totalNpr)}</p>
          <p>{summary.itemQuantity} {summary.itemQuantity === 1 ? "item" : "items"}</p>
        </div>
        <p className="break-words text-sm text-slate-700">{summary.customerName ?? "Walk-in Customer"}</p>
        <p className="text-xs text-slate-600">Opened {formatSalesDate(summary.openedAt)}</p>
      </div>}
      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        {canOpen && <Link href={`/tables/${table.id}`} className={buttonStyles({ variant: occupied ? "primary" : "outline" })}
          aria-label={`${occupied ? "Open Table" : "Open Order"} · ${table.name}`}>
          {occupied ? "Open Table" : "Open Order"} <ArrowRight className="size-4" aria-hidden="true" />
        </Link>}
        {onAction && <>
          <Button variant="ghost" onClick={() => onAction({ action: "edit", table })} aria-label={`Edit ${table.name}`}>
            <Pencil className="size-4" aria-hidden="true" /> Edit
          </Button>
          {!occupied && <Button variant="ghost" onClick={() => onAction({ action: table.status === "disabled" ? "enable" : "disable", table })}
            aria-label={`${table.status === "disabled" ? "Enable" : "Disable"} ${table.name}`}>
            {table.status === "disabled" ? "Enable" : "Disable"}
          </Button>}
        </>}
      </div>
    </article>
  );
}

function Floor({ cafeId, branchId, branchName }: { cafeId: string; branchId: string; branchName: string }) {
  const { role, user } = useAuth();
  const canManage = Boolean(user) && hasPermission(role, "tables:manage");
  const [editor, setEditor] = useState<EditAction | null>(null);
  const tableId = useRef<string | null>(null);
  const read = useCallback((cursor: CoreCursor | null) => listTables(cafeId, branchId, cursor), [cafeId, branchId]);
  const floor = useCorePage(`${cafeId}/${branchId}`, read);
  const rows = floor.data?.rows ?? [];
  const current = editor && "table" in editor ? editor.table : null;
  const editFields = editor?.action === "create" || editor?.action === "edit";
  const title = editor?.action === "create" ? "Add Table" : editor?.action === "edit" ? "Edit Table"
    : editor?.action === "enable" ? "Enable Table" : "Disable Table";

  return <>
    <PageHeader title="Tables" description={branchName} actions={<>
      <Button variant="outline" onClick={() => floor.refresh()}>Refresh</Button>
      {canManage && <Button onClick={() => { tableId.current = crypto.randomUUID(); setEditor({ action: "create" }); }}>
        <Plus aria-hidden="true" className="size-4" /> Add Table
      </Button>}
    </>} />
    {floor.status === "loading" && <PanelSkeleton label="Loading tables" />}
    {floor.status === "error" && <ApplicationState kind="error" title="Unable to load tables"
      description={salesReadError(floor.error, "Try refreshing the table floor.")} onRetry={() => floor.refresh()} />}
    {floor.status === "ready" && <>
      {rows.length ? <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {rows.map((table) => <TableCard key={table.id} table={table} onAction={canManage ? setEditor : undefined} />)}
      </div> : <EmptyState icon={Armchair} title="No tables have been created for this branch."
        description={canManage ? "Add your first table to start recording dine-in orders." : "Ask a manager to add tables to this branch."} />}
      <PageControls page={floor.page} previous={floor.previous} next={floor.next} />
    </>}
    {editor && user && canManage && <OperationEditor title={title}
      description={editor.action === "disable" ? `${current?.name} will be unavailable for new orders.` : !editFields ? current?.name : undefined}
      destructive={editor.action === "disable"} onClose={() => setEditor(null)}
      submitLabel={editor.action === "edit" ? "Save changes" : title} onSuccess={() => floor.refresh(editor.action === "create")}
      onSave={async (form) => {
        const id = current?.id ?? tableId.current;
        if (!id) return;
        const scope = { id, cafeId, branchId };
        try {
          if (editor.action === "create" || editor.action === "edit") {
            await submitTableMutation(user, { ...scope, action: editor.action, fields: {
              name: fieldText(form, "name"), code: fieldText(form, "code"), capacity: fieldNumber(form, "capacity"),
              sortOrder: fieldNumber(form, "sortOrder") ?? 0,
            } });
          } else {
            await submitTableMutation(user, { ...scope, action: editor.action });
          }
        } catch (error) {
          throw new CoreValidationError(error instanceof Error ? error.message : "The table change couldn’t be saved.");
        }
      }}>
      {editFields && <>
        <TextField label="Table name" name="name" maxLength={80} required defaultValue={current?.name} />
        <TextField label="Code (optional)" name="code" maxLength={24} defaultValue={current?.code ?? ""} />
        <TextField label="Capacity (optional)" type="number" name="capacity" min={1} max={9999} defaultValue={current?.capacity ?? ""} />
        <TextField label="Sort order" type="number" name="sortOrder" min={0} max={999999} defaultValue={current?.sortOrder ?? 0} />
      </>}
    </OperationEditor>}
  </>;
}

export function TableFloor() {
  const workspace = useCafeWorkspace();
  const branch = workspace?.activeBranch;
  if (!workspace || !branch) return <>
    <PageHeader title="Tables" />
    <EmptyState title="No active branch available" description="Select an active branch or ask a manager to check your assignment." />
  </>;
  const cafeId = workspace.activeCafe.id;
  return <Floor key={`${cafeId}/${branch.id}`} cafeId={cafeId} branchId={branch.id} branchName={branch.name} />;
}
