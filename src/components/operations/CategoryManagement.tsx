"use client";

import { useCallback, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useCorePage } from "@/hooks/useCorePage";
import { listCategories, submitCategory } from "@/services/categoryService";
import type { CoreCursor } from "@/services/coreFirestore";
import { useAuth } from "@/providers/AuthProvider";
import type { Category, RecordStatus } from "@/types/coreDomain";
import { CoreValidationError } from "@/utils/coreValidation";
import { fieldNumber, fieldText, SelectField, statusOptions, TextAreaField, TextField } from "./Fields";
import { OperationEditor } from "./OperationEditor";
import { OperationsList, OperationNotice, RecordBadge, searchPage } from "./OperationsList";

type Editor = { action: "create"; id: string } | { action: "edit" | "status"; category: Category };

export function CategoryManagement({ cafeId, canManage }: { cafeId: string; canManage: boolean }) {
  const { user } = useAuth();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const read = useCallback((cursor: CoreCursor | null) => listCategories(cafeId, cursor), [cafeId]);
  const list = useCorePage(cafeId, read);
  const rows = searchPage(list.data?.rows ?? [], search, ({ name }) => [name]);
  const category = editor && "category" in editor ? editor.category : undefined;
  const nextStatus = category?.status === "active" ? "inactive" : "active";

  const createButton = canManage && <Button onClick={() => setEditor({ action: "create", id: crypto.randomUUID() })}><Plus className="size-4" /> New category</Button>;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4">
        <TextField label="Search this page" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Category name" />
        {createButton}
      </div>
      <OperationNotice message={notice} />
      <OperationsList<Category> {...list} title="Categories" rows={rows}
        emptyTitle={search ? "No matching categories on this page" : "No categories yet"}
        emptyDescription={search ? "Try a different name or browse the other pages." : "Create categories to organise your menu items."}
        emptyAction={!search && createButton} columns={[
          { label: "Category", cell: (row) => row.name },
          { label: "Description", cell: (row) => <span className="block max-w-64 truncate" title={row.description ?? undefined}>{row.description || "—"}</span> },
          { label: "Sort order", cell: (row) => row.sortOrder },
          { label: "Status", cell: (row) => <RecordBadge status={row.status} /> },
          ...(canManage ? [{ label: "Actions", cell: (row: Category) => <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => setEditor({ action: "edit", category: row })}>Edit</Button>
            <Button size="sm" variant="outline" onClick={() => setEditor({ action: "status", category: row })}>{row.status === "active" ? "Deactivate" : "Activate"}</Button>
          </div> }] : []),
        ]} />
      {editor && <OperationEditor
        title={editor.action === "status" ? `${nextStatus === "active" ? "Activate" : "Deactivate"} category`
          : editor.action === "edit" ? "Edit category" : "New category"}
        description={editor.action === "status" ? category?.name : undefined}
        destructive={editor.action === "status" && nextStatus === "inactive"}
        submitLabel={editor.action === "create" ? "Create category" : editor.action === "status" ? (nextStatus === "inactive" ? "Deactivate" : "Activate") : undefined}
        onClose={() => setEditor(null)} onSuccess={() => { setNotice("Category saved."); list.refresh(editor.action === "create"); }}
        onSave={async (form) => {
          if (!user) throw new CoreValidationError("Sign in again to continue.");
          if (editor.action === "status") return submitCategory(user.uid, cafeId, editor.category.id, { action: "status", fields: { status: nextStatus } });
          const input = {
            name: fieldText(form, "name"), description: fieldText(form, "description"),
            sortOrder: fieldNumber(form, "sortOrder") ?? 0, status: fieldText(form, "status") as RecordStatus,
          };
          return submitCategory(user.uid, cafeId, editor.action === "create" ? editor.id : editor.category.id,
            { action: editor.action, fields: input });
        }}>
        {editor.action !== "status" && <>
          <TextField label="Category name" name="name" required maxLength={100} defaultValue={category?.name} />
          <TextField label="Sort order" name="sortOrder" type="number" min="0" max="9999" defaultValue={category?.sortOrder ?? 0} />
          <SelectField label="Status" name="status" options={statusOptions} defaultValue={category?.status ?? "active"} />
          <TextAreaField label="Description" name="description" maxLength={500} defaultValue={category?.description ?? ""} />
        </>}
      </OperationEditor>}
    </>
  );
}
