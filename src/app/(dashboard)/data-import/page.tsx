"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { History, Upload } from "lucide-react";
import type { User } from "firebase/auth";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { useWorkspaceRead } from "@/hooks/useWorkspaceRead";
import { useAuth } from "@/providers/AuthProvider";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { importTypes, type ImportHistoryEntry, type ImportJob, type ImportType, type ReviewOptions } from "@/types/imports";
import { ImportReview, statusLabels, tableHeader, timestamp } from "./ImportReview";

const control = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";
const panel = "space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6";
type JobResponse = { job: ImportJob };
type HistoryResponse = { jobs: ImportHistoryEntry[]; next: string | null };

export default function DataImportPage() {
  const workspace = useCafeWorkspace();
  const { user } = useAuth();
  const cafeId = workspace?.activeCafe.id;
  return <>
    <PageHeader title="Data import" description="Bring historical sales, customers, expenses, and inventory movements into TasteTrack." />
    {cafeId && user && <ImportWorkspace key={`${cafeId}-${user.uid}`} cafeId={cafeId} user={user} branches={workspace.branches} />}
  </>;
}

function ImportWorkspace({ cafeId, user, branches }: { cafeId: string; user: User; branches: { id: string; name: string }[] }) {
  const [type, setType] = useState<ImportType>("sales");
  const [after, setAfter] = useState<string | null>(null);
  const [job, setJob] = useState<ImportJob | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const actionController = useRef<AbortController | null>(null);
  useEffect(() => () => actionController.current?.abort(), []);
  const api = useCallback(async <T,>(query: Record<string, string>, options?: RequestInit): Promise<T> => {
    const params = new URLSearchParams({ cafeId, ...query });
    const headers = new Headers(options?.headers);
    const token = await user.getIdToken().catch(() => {
      throw new Error("Could not verify your sign-in. Try again or sign in again.");
    });
    headers.set("Authorization", `Bearer ${token}`);
    const response = await fetch(`/api/imports?${params}`, { ...options, headers, cache: "no-store" }).catch(() => {
      throw new Error("The connection was interrupted. Check your connection and try again.");
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.message ?? "The import request could not be completed. Try again.");
    return data as T;
  }, [cafeId, user]);
  const loadHistory = useCallback(() => api<HistoryResponse>(after ? { after } : {}), [api, after]);
  const history = useWorkspaceRead(loadHistory);

  async function run(label: string, operation: (signal: AbortSignal) => Promise<void>) {
    if (actionController.current) return;
    const controller = new AbortController();
    actionController.current = controller;
    const { signal } = controller;
    setBusy(label);
    setError("");
    try { await operation(signal); }
    catch (error) {
      if (!signal.aborted) setError(error instanceof Error ? error.message : "The import request could not be completed.");
    } finally {
      actionController.current = null;
      if (!signal.aborted) {
        setBusy("");
        history.retry();
      }
    }
  }

  function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("csv");
    if (!(file instanceof File) || !file.size) { setError("Choose a CSV file."); return; }
    const branchId = type === "customers" ? "" : String(form.get("branch") ?? "");
    void run("Uploading and checking CSV…", async (signal) => {
      const data = await api<JobResponse>({ action: "upload", type, branchId, fileName: file.name }, {
        method: "POST", headers: { "Content-Type": file.type || "text/csv" }, body: file, signal,
      });
      if (!signal.aborted) setJob(data.job);
    });
  }

  function action(jobId: string, body: Record<string, unknown>, signal: AbortSignal) {
    return api<JobResponse>({}, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, cafeId, jobId }), signal });
  }

  function validate(options: ReviewOptions) {
    if (!job) return;
    void run("Validating rows and preparing records…", async (signal) => {
      const data = await action(job.id, { action: "validate", options, revision: job.revision }, signal);
      if (!signal.aborted) setJob(data.job);
    });
  }

  function process(confirm: boolean) {
    if (!job) return;
    void run("Importing records and updating analytics…", async (signal) => {
      let current = job;
      if (confirm) {
        const data = await action(job.id, { action: "confirm", confirmed: true, revision: job.revision }, signal);
        current = data.job;
        if (!signal.aborted) setJob(current);
      }
      while (!signal.aborted && current.status === "importing") {
        const data = await action(job.id, { action: "process" }, signal);
        current = data.job;
        if (!signal.aborted) setJob(current);
      }
    });
  }

  return <>
    <section className={panel} aria-labelledby="upload-title">
      <h2 id="upload-title" className="flex items-center gap-2 text-lg font-semibold"><Upload className="size-5" aria-hidden="true" /> Upload CSV</h2>
      <form onSubmit={upload} className="grid items-end gap-4 md:grid-cols-[1fr_1fr_1.4fr_auto]">
        <label className="grid gap-1 text-sm font-medium">Import type
          <select className={control} value={type} onChange={(event) => setType(event.target.value as ImportType)} disabled={Boolean(busy)}>
            {Object.entries(importTypes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">Default branch
          <select name="branch" className={control} disabled={type === "customers" || Boolean(busy)}>
            <option value="">{type === "expenses" ? "Cafe-wide unless mapped" : type === "customers" ? "Cafe-wide" : "Use CSV branch values"}</option>
            {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-medium">CSV file
          <input type="file" name="csv" accept=".csv,text/csv" className={control} required disabled={Boolean(busy)} />
        </label>
        <Button type="submit" disabled={Boolean(busy)}>Upload CSV</Button>
      </form>
      <p className="text-sm text-slate-600">Use a UTF-8, comma-separated file with a header row. You’ll review matched columns and normalized values before confirming.</p>
    </section>
    <div aria-live="polite">
      {busy && <p className="rounded-lg bg-sky-50 px-4 py-3 text-sm text-sky-950" role="status">{busy}</p>}
    </div>
    {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-900" role="alert">{error}</p>}
    {job && <ImportReview key={`${job.id}-${job.revision ?? ""}`} job={job} branches={branches} busy={Boolean(busy)} api={api} onValidate={validate} onProcess={process}
      onRefresh={() => void run("Loading import job…", async (signal) => {
        const data = await api<JobResponse>({ jobId: job.id }, { signal });
        if (!signal.aborted) setJob(data.job);
      })} />}
    <section className={panel} aria-labelledby="history-title">
      <h2 id="history-title" className="flex items-center gap-2 text-lg font-semibold"><History className="size-5" aria-hidden="true" /> Import history</h2>
      {history.status === "loading" && <p className="text-sm text-slate-600" role="status">Loading history…</p>}
      {history.status === "error" && <div className="space-y-2">
        <p role="alert" className="text-sm text-rose-900">{history.error instanceof Error ? history.error.message : "Import history is unavailable."}</p>
        <Button variant="outline" onClick={history.retry}>Retry history</Button>
      </div>}
      {history.data && (history.data.jobs.length ? <>
        <div className="overflow-x-auto" role="region" aria-label="Import history table" tabIndex={0}>
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead><tr className={tableHeader}>{["Date", "File", "Type", "Branch", "Rows", "Imported", "Errors", "Status", "Imported by"].map((label) =>
              <th key={label} scope="col" className="px-3 py-2">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{history.data.jobs.map((entry) => <tr key={entry.id}>
              <td className="px-3 py-3">{timestamp(entry.createdAt)}</td>
              <th scope="row" className="px-3 py-3 text-left">
                <button className="font-semibold text-sky-800 underline disabled:opacity-50" disabled={Boolean(busy)} onClick={() =>
                  void run("Loading import job…", async (signal) => {
                    const data = await api<JobResponse>({ jobId: entry.id }, { signal });
                    if (!signal.aborted) { setJob(data.job); document.getElementById("import-details")?.scrollIntoView({ block: "start" }); }
                  })}>{entry.fileName}</button>
              </th>
              {[importTypes[entry.importType], entry.branchName, entry.totalRows, entry.importedRows, entry.invalidRows + entry.failedRows,
                statusLabels[entry.status], entry.confirmedByName ?? entry.createdByName].map((value, index) =>
                <td key={index} className="px-3 py-3">{value}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
        {(after || history.data.next) && <div className="flex gap-2">
          {after && <Button variant="outline" onClick={() => setAfter(null)}>Newest jobs</Button>}
          {history.data.next && <Button variant="outline" onClick={() => setAfter(history.data.next)}>Older jobs</Button>}
        </div>}
      </> : <p className="text-sm text-slate-600">No import jobs yet.</p>)}
    </section>
  </>;
}
