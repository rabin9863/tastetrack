"use client";

import { useCallback, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { BranchField, fieldNumber, fieldText, SelectField, TextAreaField, TextField } from "@/components/operations/Fields";
import { OperationEditor } from "@/components/operations/OperationEditor";
import { formatNpr, OperationNotice, OperationsList } from "@/components/operations/OperationsList";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { isBranchRestricted } from "@/config/roles";
import { useCorePage } from "@/hooks/useCorePage";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { formatDate, toDate } from "@/services/cafeService";
import type { CoreCursor } from "@/services/coreFirestore";
import { createExpense, deleteExpense, listExpenses, updateExpense, type ExpenseFilters } from "@/services/expenseService";
import { expenseCategories, type Expense, type ExpenseCategory } from "@/types/coreDomain";
import { coreErrorMessage, CoreValidationError } from "@/utils/coreValidation";
import { nepalDateInput, nepalStartOfDay } from "@/utils/nepalDate";

const categoryOptions = Object.entries(expenseCategories).map(([value, label]) => ({ value, label }));
type Editor = { action: "create" } | { action: "edit" | "delete"; expense: Expense };

export default function ExpensesPage() {
  const workspace = useCafeWorkspace();
  const cafeId = workspace?.activeCafe.id ?? "";
  const { user, activeMembership } = useAuth();
  const restricted = isBranchRestricted(activeMembership);
  const branches = workspace?.branches ?? [];
  const branchNames = new Map(branches.map((entry) => [entry.id, entry.name]));
  const [filters, setFilters] = useState<ExpenseFilters>({});
  const [rangeError, setRangeError] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [notice, setNotice] = useState("");
  const branchId = restricted && !branches.some(({ id }) => id === filters.branchId)
    ? workspace?.activeBranch?.id ?? branches[0]?.id : filters.branchId;
  const read = useCallback((cursor: CoreCursor | null) => restricted && !branchId
    ? Promise.resolve({ rows: [], next: null }) : listExpenses(cafeId, { ...filters, branchId }, cursor), [cafeId, filters, branchId, restricted]);
  const list = useCorePage(JSON.stringify([cafeId, filters, branchId]), read);
  const mutationId = useRef<string | null>(null);
  function openEditor(next: Editor) {
    mutationId.current = null;
    setEditor(next);
  }
  const expense = editor && "expense" in editor ? editor.expense : undefined;
  const date = toDate(expense?.expenseDate);
  const filtered = Boolean(filters.branchId || filters.category || filters.from || filters.through);
  const createButton = <Button onClick={() => openEditor({ action: "create" })}><Plus className="size-4" /> Add expense</Button>;

  return (
    <>
      <PageHeader title="Expenses" description="Record operating costs and review transactions by branch, category, and date." actions={createButton} />
      <form className="rounded-2xl border border-slate-200 bg-white p-4" onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const from = fieldText(form, "from");
        const through = fieldText(form, "through");
        setRangeError("");
        try {
          if (from && through && nepalStartOfDay(from) > nepalStartOfDay(through)) {
            throw new CoreValidationError("Choose an end date on or after the start date.");
          }
          setFilters({ from, through, branchId: fieldText(form, "branch"), category: (fieldText(form, "category") || undefined) as ExpenseCategory | undefined });
        } catch (error) { setRangeError(coreErrorMessage(error)); }
      }} onReset={() => { setFilters({}); setRangeError(""); }}>
        <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
          <TextField label="From date" name="from" type="date" />
          <TextField label="Through date" name="through" type="date" />
          <BranchField name="branch" branches={branches} emptyLabel={restricted ? undefined : "All branches"} defaultValue={branchId ?? ""} />
          <SelectField label="Category" name="category" options={[{ value: "", label: "All categories" }, ...categoryOptions]} />
          <div className="flex gap-1.5">
            <Button type="submit" variant="outline" className="h-11">Apply filters</Button>
            <Button type="reset" variant="ghost" className="h-11">Reset</Button>
          </div>
        </div>
        {rangeError && <p role="alert" className="mt-2 text-sm text-red-700">{rangeError}</p>}
      </form>
      <OperationNotice message={notice} />
      <OperationsList<Expense> {...list} title="Expenses" rows={list.data?.rows ?? []}
        emptyTitle={filtered ? "No expenses recorded for this period" : "No expenses recorded yet"}
        emptyDescription={filtered ? "Change the branch, category, or date range to see other expenses." : "Add an expense to track operating costs."}
        emptyAction={!filtered && createButton} columns={[
          { label: "Date", cell: (row) => formatDate(row.expenseDate) },
          { label: "Category", cell: (row) => expenseCategories[row.category] },
          { label: "Description", cell: (row) => <span className="block max-w-64 truncate" title={row.description}>{row.description}</span> },
          { label: "Branch", cell: (row) => row.branchId ? branchNames.get(row.branchId) ?? "Assigned branch" : "Cafe-wide" },
          { label: "Amount", cell: (row) => <span className="font-semibold tabular-nums">{formatNpr(row.amountNpr)}</span> },
          { label: "Payment method", cell: (row) => row.paymentMethod || "—" },
          { label: "Created by", cell: (row) => row.createdByUserId === user?.uid ? "You" : <span title={row.createdByUserId} className="inline-block max-w-24 truncate align-middle">{row.createdByUserId}</span> },
          { label: "Actions", cell: (row) => <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => openEditor({ action: "edit", expense: row })}>Edit</Button>
            <Button size="sm" variant="ghost" className="text-red-700" onClick={() => openEditor({ action: "delete", expense: row })}>Delete</Button>
          </div> },
        ]} />
      {user && editor?.action === "delete" && <OperationEditor title="Delete expense" submitLabel="Delete expense" destructive
        description={`Remove “${editor.expense.description}” from the expense ledger and its analytics totals?`}
        onClose={() => setEditor(null)} onSuccess={() => { setNotice("Expense deleted."); list.refresh(true); }}
        onSave={() => deleteExpense(cafeId, editor.expense.id, user.uid, mutationId.current ??= crypto.randomUUID())} />}
      {user && editor && editor.action !== "delete" && <OperationEditor title={expense ? "Edit expense" : "Add expense"} submitLabel={expense ? "Save changes" : "Record expense"}
        onClose={() => setEditor(null)} onSuccess={() => { setNotice("Expense saved."); list.refresh(!expense); }}
        onSave={async (form) => {
          const input = {
            description: fieldText(form, "description"), category: fieldText(form, "category") as ExpenseCategory,
            amountNpr: fieldNumber(form, "amount") ?? Number.NaN, date: fieldText(form, "date"),
            branchId: fieldText(form, "branch"), paymentMethod: fieldText(form, "payment"), notes: fieldText(form, "notes"),
          };
          const requestId = mutationId.current ??= crypto.randomUUID();
          return expense ? updateExpense(cafeId, expense.id, user.uid, input, requestId) : createExpense(cafeId, user.uid, input, requestId);
        }}>
        <TextField label="Description" name="description" required maxLength={250} defaultValue={expense?.description} wide />
        <SelectField label="Category" name="category" required options={categoryOptions} defaultValue={expense?.category ?? "ingredients"} />
        <TextField label="Amount (NPR)" name="amount" type="number" min="0.01" step="0.01" required defaultValue={expense?.amountNpr} />
        <TextField label="Expense date" name="date" type="date" required defaultValue={nepalDateInput(date ?? new Date())} />
        <BranchField name="branch" branches={branches} emptyLabel={restricted ? undefined : "Cafe-wide"} required={restricted} retainedId={expense?.branchId ?? undefined}
          defaultValue={expense ? expense.branchId ?? "" : workspace?.activeBranch?.id ?? ""} />
        <TextField label="Payment method" name="payment" placeholder="Cash, bank transfer…" maxLength={60} defaultValue={expense?.paymentMethod ?? ""} />
        <TextAreaField label="Notes" name="notes" maxLength={1000} defaultValue={expense?.notes ?? ""} />
      </OperationEditor>}
    </>
  );
}
