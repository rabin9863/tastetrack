"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { OperationDialog } from "@/components/operations/OperationEditor";
import { formatNpr, RecordBadge } from "@/components/operations/OperationsList";
import { Button } from "@/components/ui/Button";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { submitCustomer } from "@/services/customerService";
import type { Customer } from "@/types/coreDomain";
import { coreErrorMessage } from "@/utils/coreValidation";

interface Review {
  duplicateCount: number;
  invalidPhones: number;
  groups: { phone: string; customers: Customer[] }[];
}

export function CustomerRemediation({ cafeId, onClose, onChange }: { cafeId: string; onClose: () => void; onChange: () => void }) {
  const request = useCallback(<T,>(body: object) => submitCustomer<T>({ cafeId, ...body }, "/api/customers/remediation"), [cafeId]);
  const read = useCallback(() => request<Review>({ action: "review" }), [request]);
  const state = useWorkspaceRead(read);
  const [choice, choose] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const waiting = useRef(false);

  async function run(action: () => Promise<string>) {
    if (waiting.current) return;
    waiting.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      setMessage(await action());
      setConfirm(null);
      state.retry();
      onChange();
    } catch (error) {
      setError(coreErrorMessage(error));
    } finally {
      waiting.current = false;
      setBusy(false);
    }
  }

  async function backfill() {
    let after: string | null = null;
    let indexed = 0;
    const conflicts: string[] = [];
    do {
      const result: { indexed: number; conflictingPhones: string[]; next: string | null } = await request({ action: "backfill", after });
      after = result.next;
      indexed += result.indexed;
      conflicts.push(...result.conflictingPhones);
    } while (after);
    const examples = conflicts.slice(0, 10).join(", ");
    return `${indexed} phone indexes created.${conflicts.length ? ` ${conflicts.length} conflicting entries need review. ${examples}${conflicts.length > 10 ? " and more" : ""}.` : ""}`;
  }

  return <OperationDialog title="Review duplicate phones" onClose={onClose} waiting={waiting}
    description="Choose which profile to keep for each shared mobile number. The merge rebuilds customer totals from paid bills and keeps the other profiles as aliases.">
    <div className="space-y-4 p-5 sm:p-7">
      {state.status === "loading" && <p role="status" className="text-sm">Checking customer identities…</p>}
      {state.status === "error" && <p role="alert" className="text-sm text-red-700">{coreErrorMessage(state.error)}</p>}
      {state.data && <p className="text-sm text-slate-700">{state.data.duplicateCount} duplicate phone groups · {state.data.invalidPhones} invalid stored numbers</p>}
      {Boolean(state.data && state.data.duplicateCount > 100) && <p className="text-sm">Showing the first 100 groups. More appear as groups are resolved.</p>}
      {state.data?.groups.map(({ phone, customers }) => <fieldset key={phone} disabled={busy} className="space-y-2 rounded-lg border border-slate-200 p-3">
        <legend className="px-1 font-semibold">{phone}</legend>
        {customers.map((customer) => <div key={customer.id} className="flex flex-wrap items-center gap-2 text-sm">
          <label className="flex flex-1 items-center gap-2">
            <input type="radio" name={phone} checked={choice[phone] === customer.id} onChange={() => { choose({ ...choice, [phone]: customer.id }); setConfirm(null); }} />
            <span>{customer.name} · {customer.totalOrders ?? 0} orders · {formatNpr(customer.totalSpentNpr)}</span>
          </label>
          <RecordBadge status={customer.status} />
          <Link className="text-red-700 underline" href={`/customers/${customer.id}`}>View profile</Link>
        </div>)}
        {confirm === phone ? <div className="space-y-2">
          <p className="text-sm">Keep {customers.find(({ id }) => id === choice[phone])?.name} as the canonical customer? Other profiles in this group will be marked merged.</p>
          <Button size="sm" onClick={() => void run(async () => {
            const result = await request<{ alreadyMerged: true } | { merged: number; rebuiltOrders: number }>({
              action: "merge", canonicalId: choice[phone], phone, customerIds: customers.map(({ id }) => id),
            });
            return "alreadyMerged" in result ? "This customer group has already been merged."
              : `${result.merged} ${result.merged === 1 ? "profile" : "profiles"} merged. Customer totals rebuilt from ${result.rebuiltOrders} paid orders.`;
          })}>Confirm merge</Button>
        </div> : <Button size="sm" variant="outline" disabled={!choice[phone]} onClick={() => setConfirm(phone)}>Merge Customers</Button>}
      </fieldset>)}
      {message && <p role="status" className="text-sm text-emerald-800">{message}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        {state.status === "error" && <Button variant="outline" onClick={state.retry}>Retry review</Button>}
        <Button variant="outline" disabled={busy || state.status !== "ready"} onClick={() => void run(backfill)}>{busy ? "Working…" : "Backfill phone index"}</Button>
        <Button variant="outline" disabled={busy} onClick={onClose}>Close</Button>
      </div>
    </div>
  </OperationDialog>;
}
