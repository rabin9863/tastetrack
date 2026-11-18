"use client";

import { useCallback, useState } from "react";
import { Plus, Search } from "lucide-react";
import { OperationDialog, OperationEditor } from "@/components/operations/OperationEditor";
import { fieldText, SelectField, statusOptions, TextAreaField, TextField } from "@/components/operations/Fields";
import { formatNpr, OperationNotice, OperationsList, RecordBadge, searchPage } from "@/components/operations/OperationsList";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { hasPermission } from "@/config/roles";
import { useCorePage } from "@/hooks/useCorePage";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { formatDate } from "@/services/cafeService";
import type { CoreCursor } from "@/services/coreFirestore";
import { createCustomer, findCustomerByPhone, listCustomers, setCustomerStatus, updateCustomer } from "@/services/customerService";
import type { Customer, RecordStatus } from "@/types/coreDomain";
import { coreErrorMessage, optionalPhone } from "@/utils/coreValidation";

type Editor = { type: "create" } | { type: "edit" | "view" | "status"; customer: Customer };

function CustomerDetails({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  return (
    <OperationDialog title={customer.name} description="Customer overview" onClose={onClose}>
      <div className="space-y-5 p-5 sm:p-7">
        <div className="flex items-center gap-3">
          <Avatar name={customer.name} /><div className="min-w-0 break-words text-sm text-slate-700">
            <p>{customer.phoneNumber || "No phone added"}</p>{customer.email && <p>{customer.email}</p>}
          </div><RecordBadge status={customer.status} />
        </div>
        {customer.notes && <p className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-sm">{customer.notes}</p>}
        <dl className="grid grid-cols-2 gap-3">
          {[
            ["Total visits", String(customer.totalVisits)],
            ["Total spent", formatNpr(customer.totalSpentNpr)],
            ["Average bill", formatNpr(customer.averageOrderValueNpr)],
            ["Last visit", formatDate(customer.lastVisitAt)],
            ["Loyalty points", String(customer.loyaltyPoints)],
          ].map(([label, value]) => <div key={label} className="rounded-lg border border-slate-200 p-3">
            <dt className="text-xs text-slate-600">{label}</dt><dd className="mt-1 font-semibold">{value}</dd>
          </div>)}
        </dl>
        <div className="divide-y divide-slate-100">
          {[
            ["Recent orders", "Order history will appear after order processing is connected."],
            ["Favourite items", "Favourite items will appear after customers place orders."],
            ["Customer analytics", "Insights will appear after customer activity is available."],
          ].map(([heading, body]) => <section key={heading} className="py-3">
            <h3 className="text-sm font-semibold">{heading}</h3><p className="mt-1 text-sm text-slate-600">{body}</p>
          </section>)}
        </div>
        <div className="flex justify-end"><Button variant="outline" onClick={onClose}>Close</Button></div>
      </div>
    </OperationDialog>
  );
}

export default function CustomersPage() {
  const cafeId = useCafeWorkspace()?.activeCafe.id ?? "";
  const { role } = useAuth();
  const canCreate = hasPermission(role, "customers:create");
  const canManage = hasPermission(role, "customers:manage");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [search, setSearch] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [status, setStatus] = useState<RecordStatus | "">("");
  const [notice, setNotice] = useState("");
  const read = useCallback((cursor: CoreCursor | null) => phone
    ? findCustomerByPhone(cafeId, phone, status || undefined, cursor)
    : listCustomers(cafeId, status || undefined, cursor), [cafeId, phone, status]);
  const list = useCorePage(JSON.stringify([cafeId, phone, status]), read);
  const rows = searchPage(list.data?.rows ?? [], search, ({ name, email }) => [name, email]);
  const current = editor && "customer" in editor ? editor.customer : undefined;
  const nextStatus = current?.status === "active" ? "inactive" : "active";
  const hasFilters = Boolean(search || phone || status);
  const createButton = canCreate && <Button onClick={() => setEditor({ type: "create" })}><Plus className="size-4" /> Add customer</Button>;

  return (
    <>
      <PageHeader title="Customers" description="Find customers by mobile number and manage your cafe’s customer records." actions={createButton} />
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
      <OperationsList<Customer> {...list} title="Customers" rows={rows}
        emptyTitle={hasFilters ? "No matching customers" : "No customers have been added yet"}
        emptyDescription={search ? "Search applies to the loaded page. Browse further or search by mobile number."
          : hasFilters ? "Check the mobile number or change the status filter." : "Add a customer to start a record for future visits and orders."}
        emptyAction={!hasFilters && createButton}
        columns={[
          { label: "Customer", cell: (row) => <button className="flex items-center gap-3 text-left hover:text-red-800" type="button"
            onClick={() => setEditor({ type: "view", customer: row })}><Avatar name={row.name} className="size-8" /><span>{row.name}</span></button> },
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
      {editor?.type === "view" && <CustomerDetails customer={editor.customer} onClose={() => setEditor(null)} />}
      {editor && editor.type !== "view" && <OperationEditor
        title={editor.type === "status" ? `${nextStatus === "active" ? "Activate" : "Deactivate"} customer`
          : editor.type === "edit" ? "Edit customer" : "Add customer"}
        description={editor.type === "status" ? current?.name : undefined}
        submitLabel={editor.type === "create" ? "Create customer" : undefined}
        onClose={() => setEditor(null)}
        onSuccess={() => { setNotice("Customer saved."); list.refresh(editor.type === "create"); }}
        onSave={async (form) => {
          if (editor.type === "status") return setCustomerStatus(cafeId, editor.customer.id, nextStatus);
          const input = { name: fieldText(form, "name"), phoneNumber: fieldText(form, "phone"), email: fieldText(form, "email"), notes: fieldText(form, "notes") };
          return editor.type === "edit" ? updateCustomer(cafeId, editor.customer.id, input) : createCustomer(cafeId, input);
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
