"use client";

import { useRef, useState, type FormEvent } from "react";
import { Search, UserRoundPlus } from "lucide-react";
import { fieldText, TextField } from "@/components/operations/Fields";
import { OperationDialog, OperationEditor } from "@/components/operations/OperationEditor";
import { Button } from "@/components/ui/Button";
import { createCustomer, findCustomerByPhone } from "@/services/customerService";
import { coreErrorMessage } from "@/utils/coreValidation";
import type { Customer } from "@/types/coreDomain";

export type PosCustomerSelection = Pick<Customer, "id" | "name">;

export function PosCustomer({
  cafeId, customer, onChange, canCreate,
}: {
  cafeId: string; customer: PosCustomerSelection | null; onChange: (value: PosCustomerSelection | null) => void; canCreate: boolean;
}) {
  const [mode, setMode] = useState<"lookup" | "create" | "existing" | null>(null);
  const [existing, setExisting] = useState<Awaited<ReturnType<typeof createCustomer>> | null>(null);
  const [phone, setPhone] = useState("");
  const [matches, setMatches] = useState<Customer[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const searching = useRef(false);
  const customerId = useRef("");

  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (searching.current) return;
    searching.current = true;
    setBusy(true);
    setError("");
    setMatches(null);
    try {
      const result = await findCustomerByPhone(cafeId, phone, "active");
      setMatches(result.rows);
    } catch (error) {
      setError(coreErrorMessage(error));
    } finally {
      setBusy(false);
      searching.current = false;
    }
  }

  return (
    <>
      <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
        <div className="min-w-0"><p className="text-xs text-slate-600">Customer</p>
          <p className="break-words text-sm font-semibold text-slate-950">{customer?.name ?? "Walk-in Customer"}</p></div>
        <Button variant="outline" onClick={() => { setMode("lookup"); setMatches(null); setError(""); }}>
          {customer ? "Change" : "Find customer"}
        </Button>
      </div>
      {mode === "lookup" && (
        <OperationDialog title="Find customer" onClose={() => setMode(null)} waiting={searching}>
          <div className="space-y-4 p-5 sm:p-7">
            <form onSubmit={(event) => void lookup(event)} className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <TextField label="Nepal mobile number" type="tel" autoComplete="tel" placeholder="+977 98XXXXXXXX"
                  value={phone} required disabled={busy} onChange={(event) => { setPhone(event.target.value); setMatches(null); setError(""); }} />
              </div>
              <Button className="h-11" type="submit" disabled={busy}><Search className="size-4" />{busy ? "Searching…" : "Search"}</Button>
            </form>
            {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            {matches?.length === 0 && <p role="status" className="rounded-lg bg-slate-50 p-4 text-sm text-slate-700">No matching customer.</p>}
            {!!matches?.length && <ul className="space-y-2">
              {matches.map((match) => <li key={match.id}>
                <button type="button" onClick={() => { onChange(match); setMode(null); }}
                  className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-left text-sm hover:border-red-400">
                  <span className="font-semibold">{match.name}</span><span className="text-slate-600">{match.phoneNumber}</span>
                </button>
              </li>)}
            </ul>}
            <div className="flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-4">
              <Button variant="outline" disabled={busy} onClick={() => { onChange(null); setMode(null); }}>Use walk-in</Button>
              {canCreate && <Button variant="outline" disabled={busy} onClick={() => {
                customerId.current = crypto.randomUUID();
                setMode("create");
              }}>
                <UserRoundPlus className="size-4" /> Add New Customer
              </Button>}
            </div>
          </div>
        </OperationDialog>
      )}
      {mode === "existing" && existing && <OperationDialog title="Customer already exists for this cafe." onClose={() => setMode(null)}>
        <div className="space-y-4 p-5 sm:p-7">
          <p className="text-sm">{existing.name} · {existing.phoneNumber}</p>
          {existing.status === "inactive" && <p className="text-sm text-slate-600">A cafe owner or admin can reactivate this profile from Customers.</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setMode(null)}>Close</Button>
            {existing.status === "active" && <Button onClick={() => { onChange(existing); setMode(null); }}>Use Existing Customer</Button>}
          </div>
        </div>
      </OperationDialog>}
      {mode === "create" && canCreate && (
        <OperationEditor title="Add new customer" submitLabel="Add and select" onClose={() => setMode((current) => current === "create" ? null : current)} onSuccess={() => setPhone("")}
          onSave={async (form) => {
            const name = fieldText(form, "name").trim();
            const record = await createCustomer(cafeId, { name, phoneNumber: fieldText(form, "phone"), email: fieldText(form, "email") }, customerId.current);
            if (record.existing) {
              setExisting(record);
              setMode("existing");
            } else onChange({ id: record.id, name: record.name });
          }}>
          <TextField label="Customer name" name="name" required maxLength={100} wide />
          <TextField label="Nepal mobile number" name="phone" type="tel" defaultValue={phone} />
          <TextField label="Email (optional)" name="email" type="email" maxLength={254} />
        </OperationEditor>
      )}
    </>
  );
}
