"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { importDateFormats, importFields, importIssuePageSize, importTypes, type ImportIssue, type ImportJob, type ImportStatus, type ReviewOptions } from "@/types/imports";

export const statusLabels: Record<ImportStatus, string> = {
  uploaded: "Uploaded", validating: "Validating", ready: "Ready to import", importing: "Importing",
  completed: "Completed", completed_with_errors: "Completed with errors", failed: "Validation failed",
};
export const tableHeader = "border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600";
const inputStyle = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";
const dateFormatter = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Kathmandu" });
const timeFormatter = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kathmandu" });
export function timestamp(value: string) { return timeFormatter.format(new Date(value)); }
const date = (value: string) => dateFormatter.format(new Date(`${value}T00:00:00Z`));

type ReviewProps = {
  job: ImportJob; busy: boolean; api: <T>(query: Record<string, string>, options?: RequestInit) => Promise<T>;
  onValidate: (options: ReviewOptions) => void; onProcess: (confirm: boolean) => void; onRefresh: () => void;
};

export function ImportReview({ job, busy, api, onValidate, onProcess, onRefresh }: ReviewProps) {
  const [options, setOptions] = useState(job.options);
  const [confirmed, setConfirmed] = useState(false);
  const editable = ["uploaded", "failed", "ready"].includes(job.status);
  const changed = JSON.stringify(options) !== JSON.stringify(job.options);
  const preview = job.preview;
  const done = ["completed", "completed_with_errors"].includes(job.status);
  const fields = importFields[job.importType];
  const running = job.status === "importing";
  const showReport = !changed && Boolean(preview?.issueCount || job.errors.length);

  return <section id="import-details" aria-labelledby="details-title" className="scroll-mt-4 space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 id="details-title" className="break-words text-lg font-semibold">{job.fileName}</h2>
        <p className="mt-1 text-sm text-slate-600">{importTypes[job.importType]} · {preview?.branches.length ? preview.branches.join(", ") : job.branchName} · Uploaded by {job.createdByName} · {timestamp(job.createdAt)}</p>
        {job.completedAt && <p className="mt-1 text-sm text-slate-600">Completed {timestamp(job.completedAt)}{job.confirmedByName && ` · Confirmed by ${job.confirmedByName}`}</p>}
      </div>
      <Badge variant={job.status === "completed" ? "success" : job.status === "failed" || job.status === "completed_with_errors" ? "warning" : "neutral"}>
        {statusLabels[job.status]}
      </Badge>
    </div>
    <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="Import row counts">
      {Object.entries({ Detected: job.totalRows, Valid: job.validRows, Invalid: job.invalidRows, Imported: job.importedRows,
        Skipped: job.skippedRows, "Import errors": job.failedRows }).map(([label, value]) => <Metric key={label} label={label} value={value} />)}
    </div>
    {editable ? <form onSubmit={(event) => { event.preventDefault(); setConfirmed(false); onValidate(options); }} className="space-y-4">
      <fieldset disabled={busy} className="space-y-3">
        <legend className="mb-1 font-semibold">Map CSV columns</legend>
        <p className="text-sm text-slate-600">Review the suggested matches. Choose Ignore for optional fields you want to leave out.</p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{fields.map((field) => <label key={field.key} className="grid min-w-0 gap-1 text-sm font-medium">
          <span>{field.label} <span className="font-normal text-slate-500">· {field.required ? "Required" : "Optional"}</span></span>
          <select className={inputStyle} required={field.required} value={options.mapping[field.key] ?? ""} onChange={(event) => {
            const selected = event.target.value;
            const mapping = { ...options.mapping };
            if (selected === "") delete mapping[field.key];
            else mapping[field.key] = Number(selected);
            setOptions({ ...options, mapping });
            setConfirmed(false);
          }}>
            <option value="">{field.required ? "Choose a column" : "Ignore"}</option>
            {job.headers.map((header, index) => <option key={index} value={index} disabled={Object.entries(options.mapping)
              .some(([other, selected]) => other !== field.key && selected === index)}>{header} ({index + 1})</option>)}
          </select>
        </label>)}</div>
        {job.importType !== "customers" && <label className="grid max-w-md gap-1 text-sm font-medium">Source date format
          <select className={inputStyle} value={options.dateFormat} onChange={(event) => {
            setOptions({ ...options, dateFormat: event.target.value as ReviewOptions["dateFormat"] });
            setConfirmed(false);
          }}>{importDateFormats.map((format) => <option key={format} value={format}>{format === "auto" ? "Detect unambiguous dates" : format}</option>)}</select>
        </label>}
        {job.importType === "sales" && <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {(["discountMode", "totalMode"] as const).map((key) => <label key={key} className="grid gap-1 text-sm font-medium">
            {key === "discountMode" ? "Discount values apply to" : "Reported totals apply to"}
            <select className={inputStyle} value={options[key]} onChange={(event) => {
              setOptions({ ...options, [key]: event.target.value as "order" | "line" });
              setConfirmed(false);
            }}>
              <option value="order">The whole order</option><option value="line">Each sale line</option>
            </select>
          </label>)}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={options.createCustomers} onChange={(event) => {
              setOptions({ ...options, createCustomers: event.target.checked }); setConfirmed(false);
            }} />
            Create customers from unmatched phone numbers and names
          </label>
        </div>}
        {(options.mapping.branch !== undefined || job.importType === "sales") && <details className="rounded-lg border border-slate-200 p-3">
          <summary className="cursor-pointer text-sm font-semibold">Map branch, product, or staff values</summary>
          <p className="mt-2 text-sm text-slate-600">Enter one source value = TasteTrack name or ID per line. Branch values in the file override the default branch.</p>
          <div className="mt-3 grid gap-3 md:grid-cols-3">{(["branch", "product", "staff"] as const).filter((key) =>
            key === "branch" ? options.mapping.branch !== undefined : job.importType === "sales").map((key) => <label key={key} className="grid gap-1 text-sm font-medium">
            {key === "branch" ? "Branch mappings" : key === "product" ? "Product mappings" : "Staff mappings"}
            <textarea className={inputStyle} rows={3} maxLength={8000} value={options.aliases[key]} onChange={(event) => {
              setOptions({ ...options, aliases: { ...options.aliases, [key]: event.target.value } }); setConfirmed(false);
            }} />
          </label>)}</div>
        </details>}
      </fieldset>
      <Button type="submit" disabled={busy}>Validate and preview</Button>
    </form> : <details className="rounded-lg border border-slate-200 p-3">
      <summary className="cursor-pointer text-sm font-semibold">Reviewed mapping</summary>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {fields.map((field) => <div key={field.key}><dt className="text-slate-600">{field.label}</dt>
          <dd className="break-words">{job.headers[job.options.mapping[field.key]] ?? "Ignored"}</dd></div>)}
        {job.importType !== "customers" && <div><dt className="text-slate-600">Date format</dt><dd>{job.options.dateFormat === "auto" ? "Detected" : job.options.dateFormat}</dd></div>}
        {Object.entries(job.options.aliases).filter(([, value]) => value).map(([key, value]) => <div key={key}>
          <dt className="capitalize text-slate-600">{key} mappings</dt><dd className="whitespace-pre-wrap break-words">{value}</dd></div>)}
      </dl>
    </details>}
    {job.status === "validating" && <div className="space-y-3">
      <p className="text-sm text-slate-600">Validation is in progress. Refresh the job to check the result.</p>
      <Button variant="outline" disabled={busy} onClick={onRefresh}>Refresh job</Button>
      <Button variant="outline" disabled={busy} onClick={() => onValidate(job.options)}>Retry interrupted validation</Button>
    </div>}
    {preview && !changed && <>
      <div className="space-y-3">
        <h3 className="font-semibold">{done ? "Reviewed import summary" : "Preview and impact"}</h3>
        <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-3 lg:grid-cols-5">
          {job.importType === "sales" && <>
            <Metric label="Orders to create" value={preview.orders} /><Metric label="Bills to create" value={preview.bills} />
            <Metric label="Products matched" value={preview.productsMatched} /><Metric label="Unmatched products" value={preview.productsUnmatched} />
          </>}
          {["sales", "customers"].includes(job.importType) && <>
            <Metric label="Customers matched" value={preview.customersMatched} /><Metric label="Customers to create" value={preview.customersToCreate} />
          </>}
          <Metric label="Previously imported rows" value={preview.duplicates} />
          {preview.from && preview.through && <Metric label="Reviewed analytics dates"
            value={preview.from === preview.through ? date(preview.from) : `${date(preview.from)} – ${date(preview.through)}`} />}
        </div>
        {preview.warnings.map((warning) => <p key={warning} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{warning}</p>)}
        {!done && preview.rows.length > 0 && <div className="overflow-x-auto rounded-lg border border-slate-200" role="region" aria-label="Normalized rows" tabIndex={0}>
          <table className="w-full text-left text-sm">
            <thead><tr className={tableHeader}>{["CSV row", "Business date", "Branch", "Record", "Normalized details"].map((label) =>
              <th key={label} scope="col" className="px-3 py-2">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{preview.rows.map((row) => <tr key={row.row}>
              {[row.row, row.date ? date(row.date) : "—", row.branch, row.record, row.details].map((value, index) =>
                <td className="break-words px-3 py-2" key={index}>{value}</td>)}
            </tr>)}</tbody>
          </table>
        </div>}
      </div>
      {job.invalidRows > 0 && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900" role="alert">Fix all validation errors before importing. To change CSV values, upload a corrected file.</p>}
    </>}
    {showReport && <Report job={job} api={api} />}
    {job.status === "ready" && !changed && <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm text-amber-950">This import will create historical records and update analytics for the selected cafe and branches.</p>
      <label className="flex items-start gap-2 text-sm font-medium"><input type="checkbox" className="mt-0.5" checked={confirmed} disabled={busy}
        onChange={(event) => setConfirmed(event.target.checked)} /> I reviewed the mapping and preview.</label>
      <Button disabled={busy || !confirmed} onClick={() => onProcess(true)}>Confirm and import</Button>
    </div>}
    {running && <div className="space-y-3 rounded-xl border border-sky-200 bg-sky-50 p-4">
      <p className="text-sm text-sky-950" role="status">{job.cursor} of {job.unitCount} records processed. Analytics update as records are written.</p>
      {!busy && <Button onClick={() => onProcess(false)}>Resume import</Button>}
    </div>}
    {done && <p role="status" className="rounded-lg bg-slate-50 p-3 text-sm text-slate-800">
      {job.importedRecords} {job.importedRecords === 1 ? "record" : "records"} imported.{" "}
      {job.importType !== "customers" && job.importedRecords > 0 && "Analytics have been updated for imported records."}{" "}
      {job.failedRows > 0 && "Review import errors before re-uploading corrected rows."}
    </p>}
  </section>;
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return <div className="min-w-0"><p className="text-xs text-slate-600">{label}</p><p className="mt-1 break-words text-sm font-semibold tabular-nums">{value}</p></div>;
}

function IssueTable({ issues }: { issues: ImportIssue[] }) {
  return <div className="overflow-x-auto rounded-lg border border-slate-200" role="region" aria-label="Row issues" tabIndex={0}>
    <table className="w-full text-left text-sm">
      <thead><tr className={tableHeader}>{["CSV row", "Status", "Issue", "Source values"].map((label) =>
        <th key={label} scope="col" className="px-3 py-2">{label}</th>)}</tr></thead>
      <tbody className="divide-y divide-slate-100">{issues.map((issue, index) => <tr key={`${issue.row}-${index}`}>
        <td className="px-3 py-2">{issue.row || "—"}</td><td className="px-3 py-2 capitalize">{issue.status}</td>
        <td className="px-3 py-2">{issue.message}</td><td className="break-words px-3 py-2 text-slate-600">{issue.source || "—"}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}

function Report({ job, api }: Pick<ReviewProps, "job" | "api">) {
  const [validation, setValidation] = useState<{ page: number; issues: ImportIssue[] } | null>(null);
  const [failures, setFailures] = useState<{ issues: ImportIssue[]; next: string | null } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const page = validation?.page ?? 0;
  const preview = job.preview;
  async function load(query: Record<string, string>, save: (data: { issues: ImportIssue[]; next: string | null }) => void) {
    setLoading(true);
    setError("");
    try { save(await api({ ...query, jobId: job.id })); }
    catch (error) { setError(error instanceof Error ? error.message : "Unable to load report."); }
    finally { setLoading(false); }
  }
  return <div className="space-y-3">
    {preview && preview.issueCount > 0 && <>
      <h3 className="font-semibold">Validation report</h3>
      <IssueTable issues={validation?.issues ?? preview.issues} />
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>{preview.issueCount} issues</span>
        {page > 0 && <Button disabled={loading} variant="outline" onClick={() => void load({ issues: String(page - 1) },
          ({ issues }) => setValidation({ page: page - 1, issues }))}>Previous issues</Button>}
        {(page + 1) * importIssuePageSize < preview.issueCount && <Button disabled={loading} variant="outline" onClick={() => void load({ issues: String(page + 1) },
          ({ issues }) => setValidation({ page: page + 1, issues }))}>Next issues</Button>}
      </div>
    </>}
    {job.errors.length > 0 && <>
      <h3 className="font-semibold">{job.failedRows ? "Import errors" : "Job error"}</h3>
      <IssueTable issues={failures?.issues ?? job.errors} />
      {job.failedRows > importIssuePageSize && (!failures || failures.next) && <Button disabled={loading} variant="outline"
        onClick={() => void load({ afterFailure: failures?.next ?? "" }, setFailures)}>{failures ? "Next import errors" : "Browse all import errors"}</Button>}
    </>}
    {error && <p role="alert" className="text-sm text-rose-900">{error}</p>}
  </div>;
}
