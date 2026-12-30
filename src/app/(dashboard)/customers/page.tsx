"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Plus, Search } from "lucide-react";
import { OperationEditor } from "@/components/operations/OperationEditor";
import { fieldText, SelectField, statusOptions, TextAreaField, TextField } from "@/components/operations/Fields";
import { formatNpr, OperationNotice, OperationsList, RecordBadge, searchPage } from "@/components/operations/OperationsList";
import { CustomerRemediation } from "@/components/operations/CustomerRemediation";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { hasPermission, isBranchRestricted } from "@/config/roles";
import { useCorePage } from "@/hooks/useCorePage";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { formatDate } from "@/services/cafeService";
import type { CoreCursor } from "@/services/coreFirestore";
import { createCustomer, findCustomerByPhone, listCustomers, setCustomerStatus, updateCustomer } from "@/services/customerService";
import type { Customer, RecordStatus } from "@/types/coreDomain";
import { coreErrorMessage, optionalPhone } from "@/utils/coreValidation";

type Editor = { type: "create"; id: string } | { type: "edit" | "status"; customer: Customer };

export default function CustomersPage() {
  const cafeId = useCafeWorkspace()?.activeCafe.id ?? "";
  const { role, activeMembership } = useAuth();
  const canCreate = hasPermission(role, "customers:create");
  const canManage = hasPermission(role, "customers:manage");
  const canReconcile = canManage && !isBranchRestricted(activeMembership);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [search, setSearch] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [status, setStatus] = useState<RecordStatus | "">("");
  const [notice, setNotice] = useState("");
  const [existingId, setExistingId] = useState<string | null>(null);
  const [review, setReview] = useState(false);
  const read = useCallback((cursor: CoreCursor | null) => phone
    ? findCustomerByPhone(cafeId, phone, status || undefined)
    : listCustomers(cafeId, status || undefined, cursor), [cafeId, phone, status]);
  const list = useCorePage(JSON.stringify([cafeId, phone, status]), read);
  const rows = searchPage(list.data?.rows ?? [], search, ({ name, email }) => [name, email]);
  const current = editor && "customer" in editor ? editor.customer : undefined;
  const nextStatus = current?.status === "active" ? "inactive" : "active";
  const hasFilters = Boolean(search || phone || status);
  const createButton = canCreate && <Button onClick={() => setEditor({ type: "create", id: crypto.randomUUID() })}><Plus className="size-4" /> Add customer</Button>;

  return (
    <>
      <PageHeader title="Customers" description="Find customers by mobile number and manage your cafe’s customer records." actions={<div className="flex flex-wrap gap-2">
        {canReconcile && <Button variant="outline" onClick={() => setReview(true)}>Review duplicate phones</Button>}
        {createButton}
      </div>} />
      <div className="grid items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1.4fr]">
        <TextField label="Search this page" type="search" placeholder="Name or email" value={search} onChange={(event) => setSearch(event.target.value)} />
        <SelectField label="Status" options={[{ value: "", label: "All statuses" }, ...statusOptions]} value={status}
          onChange={(event) => setStatus(event.target.value as RecordStatus | "")} />
        <form onSubmit={(event) => {
          event.preventDefault();
          setPhoneError("");
          try { setPhone(optionalPhone(phoneInput) ?? ""); } catch (error) { setPhoneError(coreErrorMessage(error)); }
        }}>
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1"><TextField label="Find by mobile" type="tel" placeholder="+977 98XXXXXXXX"
              value={phoneInput} onChange={(event) => setPhoneInput(event.target.value)} /></div>
            <Button type="submit" variant="outline" className="h-11"><Search className="size-4" /> Find</Button>
          </div>
          {phoneError && <p role="alert" className="mt-2 text-sm text-red-700">{phoneError}</p>}
          {phone && <button type="button" className="mt-2 text-xs font-semibold text-red-700 underline"
            onClick={() => { setPhone(""); setPhoneInput(""); setPhoneError(""); }}>Clear lookup for {phone}</button>}
        </form>
      </div>
      <OperationNotice message={notice} />
      {existingId && <Link className="text-sm font-semibold text-red-700 underline" href={`/customers/${existingId}`}>View Existing Customer</Link>}
      {phone && list.status === "error" && <p role="alert" className="text-sm text-red-700">{coreErrorMessage(list.error)}</p>}
      {review && canReconcile && <CustomerRemediation cafeId={cafeId} onClose={() => setReview(false)} onChange={() => list.refresh(true)} />}
      <OperationsList<Customer> {...list} title="Customers" rows={rows}
        emptyTitle={hasFilters ? "No matching customers" : "No customers have been added yet"}
        emptyDescription={search ? "Search applies to the loaded page. Browse further or search by mobile number."
          : hasFilters ? "Check the mobile number or change the status filter." : "Add a customer to start a record for future visits and orders."}
        emptyAction={!hasFilters && createButton}
        columns={[
          { label: "Customer", cell: (row) => <Link className="flex items-center gap-3 text-left hover:text-red-800" href={`/customers/${row.id}`}>
            <Avatar name={row.name} className="size-8" /><span>{row.name}</span></Link> },
          { label: "Phone", cell: (row) => row.phoneNumber || "—" },
          { label: "Visits", cell: (row) => row.totalVisits },
          { label: "Total spent", cell: (row) => formatNpr(row.totalSpentNpr) },
          { label: "Average bill", cell: (row) => formatNpr(row.averageOrderValueNpr) },
          { label: "Last visit", cell: (row) => formatDate(row.lastVisitAt) },
          { label: "Status", cell: (row) => <RecordBadge status={row.status} /> },
          ...(canManage ? [{ label: "Actions", cell: (row: Customer) => <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => setEditor({ type: "edit", customer: row })}>Edit</Button>
            <Button size="sm" variant="outline" onClick={() => setEditor({ type: "status", customer: row })}>{row.status === "active" ? "Deactivate" : "Activate"}</Button>
          </div> }] : []),
        ]} />
      {editor && <OperationEditor
        title={editor.type === "status" ? `${nextStatus === "active" ? "Activate" : "Deactivate"} customer`
          : editor.type === "edit" ? "Edit customer" : "Add customer"}
        description={editor.type === "status" && nextStatus === "inactive" ? `${current?.name} will be hidden from new orders. Order and bill history will be preserved.` : undefined}
        destructive={editor.type === "status" && nextStatus === "inactive"}
        submitLabel={editor.type === "create" ? "Create customer" : editor.type === "status" ? (nextStatus === "inactive" ? "Deactivate" : "Activate") : undefined}
        onClose={() => setEditor(null)}
        onSuccess={() => list.refresh(editor.type === "create")}
        onSave={async (form) => {
          setExistingId(null);
          if (editor.type === "status") await setCustomerStatus(cafeId, editor.customer.id, nextStatus);
          else {
            const input = { name: fieldText(form, "name"), phoneNumber: fieldText(form, "phone"), email: fieldText(form, "email"), notes: fieldText(form, "notes") };
            if (editor.type === "edit") await updateCustomer(cafeId, editor.customer.id, input);
            else if (editor.type === "create") {
              const result = await createCustomer(cafeId, input, editor.id);
              if (result.existing) {
                setExistingId(result.id);
                setNotice(result.message ?? "Customer already exists for this cafe.");
                return;
              }
            }
          }
          setNotice("Customer saved.");
        }}>
        {editor.type !== "status" && <>
          <TextField label="Customer name" name="name" required maxLength={100} defaultValue={current?.name} wide />
          <TextField label="Mobile number (optional)" name="phone" type="tel" placeholder="+977 98XXXXXXXX" defaultValue={current?.phoneNumber ?? ""} />
          <TextField label="Email" name="email" type="email" maxLength={254} defaultValue={current?.email ?? ""} />
          <TextAreaField label="Notes" name="notes" maxLength={1000} defaultValue={current?.notes ?? ""} />
        </>}
      </OperationEditor>}
    </>
  );
}
