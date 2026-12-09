"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  importDateFormats, importFields, importIssuePageSize, importPreviewPageSize, importTypes, simpleSalesColumns,
  type ImportIssue, type ImportJob, type ImportPreview, type ImportStatus, type ReviewOptions, type SaleClassification, type SaleOverrides,
} from "@/types/imports";
import { historicalOrderTypes, historicalPaymentMethods } from "@/types/sales";
import { formatSaleNpr } from "@/utils/saleMath";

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
  branches: { id: string; name: string }[];
  onValidate: (options: ReviewOptions) => void; onProcess: (confirm: boolean) => void; onRefresh: () => void;
};

export function ImportReview({ job, busy, api, branches, onValidate, onProcess, onRefresh }: ReviewProps) {
  const [options, setOptions] = useState(job.options);
  const savedOverrides = job.options.saleOverrides ?? {};
  const [saleOverrides, setSaleOverrides] = useState<SaleOverrides>(savedOverrides);
  const [confirmed, setConfirmed] = useState(false);
  const editable = ["uploaded", "failed", "ready"].includes(job.status);
  const changed = JSON.stringify(options) !== JSON.stringify(job.options);
  const overridesChanged = Object.keys(saleOverrides).length !== Object.keys(savedOverrides).length
    || Object.entries(saleOverrides).some(([key, values]) =>
      values.paymentMethod !== savedOverrides[key]?.paymentMethod || values.orderType !== savedOverrides[key]?.orderType);
  const preview = job.preview;
  const done = ["completed", "completed_with_errors"].includes(job.status);
  const fields = importFields[job.importType];
  const simple = simpleSalesColumns(job.importType, job.headers);
  const defaults = {
    branchId: options.saleDefaults?.branchId ?? job.branchId ?? "",
    orderType: options.saleDefaults?.orderType || "unknown",
    paymentMethod: options.saleDefaults?.paymentMethod || "unknown",
  } satisfies NonNullable<ReviewOptions["saleDefaults"]>;
  const running = job.status === "importing";
  const showReport = !changed && Boolean(preview?.issueCount || job.errors.length);

  function validateReview() {
    setConfirmed(false);
    onValidate({ ...options, saleOverrides });
  }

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
    {editable ? <form onSubmit={(event) => { event.preventDefault(); validateReview(); }} className="space-y-4">
      <fieldset disabled={busy} className="space-y-3">
        <legend className="mb-1 font-semibold">{simple ? "Historical sales defaults" : "Map CSV columns"}</legend>
        {simple ? <>
          <p className="text-sm text-slate-600">Each CSV row is one order. Detected columns include {job.headers.join(", ")}.</p>
          <div className="max-w-md">
            <label className="grid min-w-0 gap-1 text-sm font-medium">Import branch
              <select required className={inputStyle} value={defaults.branchId} onChange={(event) => setOptions({ ...options, saleDefaults: { ...defaults, branchId: event.target.value } })}>
                <option value="">Choose a branch</option>
                {branches.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
          </div>
        </> : <>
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
        </>}
        {job.importType === "sales" && <div className="space-y-2">
          <p className="text-sm text-slate-600">Defaults apply to orders with blank or missing values. Choose a different default only if it applies to every order missing that value.</p>
          <ClassificationFields prefix="Default " values={defaults} onChange={(values) => {
            setOptions({ ...options, saleDefaults: { ...defaults, ...values } });
            setConfirmed(false);
          }} />
        </div>}
        {job.importType !== "customers" && <label className="grid max-w-md gap-1 text-sm font-medium">Source date format
          <select className={inputStyle} value={options.dateFormat} onChange={(event) => {
            setOptions({ ...options, dateFormat: event.target.value as ReviewOptions["dateFormat"] });
            setConfirmed(false);
          }}>{importDateFormats.map((format) => <option key={format} value={format}>{format === "auto" ? "Detect unambiguous dates" : format}</option>)}</select>
        </label>}
        {job.importType === "sales" && <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {!simple && (["discountMode", "totalMode"] as const).map((key) => <label key={key} className="grid gap-1 text-sm font-medium">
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
          <summary className="cursor-pointer text-sm font-semibold">{simple ? "Map product names" : "Map branch, product, or staff values"}</summary>
          <p className="mt-2 text-sm text-slate-600">Enter one source value = TasteTrack name or ID per line.</p>
          <div className="mt-3 grid gap-3 md:grid-cols-3">{(["branch", "product", "staff"] as const).filter((key) =>
            simple ? key === "product" : key === "branch" ? options.mapping.branch !== undefined : job.importType === "sales").map((key) => <label key={key} className="grid gap-1 text-sm font-medium">
            {key === "branch" ? "Branch mappings" : key === "product" ? "Product mappings" : "Staff mappings"}
            <textarea className={inputStyle} rows={3} maxLength={8000} value={options.aliases[key]} onChange={(event) => {
              setOptions({ ...options, aliases: { ...options.aliases, [key]: event.target.value } }); setConfirmed(false);
            }} />
          </label>)}</div>
        </details>}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>Validate and preview</Button>
        {Object.keys(saleOverrides).length > 0 && <Button type="button" variant="outline" disabled={busy} onClick={() => {
          setSaleOverrides({});
          setConfirmed(false);
        }}>Clear all overrides</Button>}
      </div>
    </form> : <details className="rounded-lg border border-slate-200 p-3">
      <summary className="cursor-pointer text-sm font-semibold">Reviewed mapping</summary>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {simple ? <>
          <div><dt className="text-slate-600">Order type column</dt><dd>{job.headers[job.options.mapping.orderType] ?? "Missing"}</dd></div>
          <div><dt className="text-slate-600">Payment method column</dt><dd>{job.headers[job.options.mapping.payment] ?? "Missing"}</dd></div>
        </> : fields.map((field) => <div key={field.key}><dt className="text-slate-600">{field.label}</dt>
          <dd className="break-words">{job.headers[job.options.mapping[field.key]] ?? "Ignored"}</dd></div>)}
        {job.importType === "sales" && <>
          <div><dt className="text-slate-600">Default order type</dt><dd>{historicalOrderTypes[defaults.orderType]}</dd></div>
          <div><dt className="text-slate-600">Default payment method</dt><dd>{historicalPaymentMethods[defaults.paymentMethod]}</dd></div>
        </>}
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
            {simple && <Metric label="Orders detected" value={job.totalRows} />}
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
        {!done && preview.rows.some((row) => row.sale) && <ParsedSalesPreview job={job} preview={preview} api={api} busy={busy}
          editable={editable} overrides={saleOverrides} setOverrides={(update) => {
            setSaleOverrides(update);
            setConfirmed(false);
          }} />}
        {!done && preview.rows.length > 0 && !preview.rows.some((row) => row.sale) && <div className="overflow-x-auto rounded-lg border border-slate-200" role="region" aria-label="Normalized rows" tabIndex={0}>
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
      {editable && overridesChanged && <div className="space-y-2">
        <p role="status" className="text-sm text-slate-600">Revalidate to save the overrides before confirming.</p>
        <Button type="button" disabled={busy} onClick={validateReview}>Apply overrides and revalidate</Button>
      </div>}
      {job.invalidRows > 0 && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900" role="alert">Fix all validation errors before importing. To change CSV values, upload a corrected file.</p>}
    </>}
    {showReport && <Report job={job} api={api} />}
    {job.status === "ready" && !changed && !overridesChanged && <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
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

function ClassificationFields({ prefix, values, emptyPayment, emptyOrderType, onChange }: {
  prefix: string;
  values: Partial<SaleClassification>;
  emptyPayment?: string;
  emptyOrderType?: string;
  onChange: (values: Partial<SaleClassification>) => void;
}) {
  return <div className="grid gap-2 sm:grid-cols-2">
    <label className="grid min-w-0 gap-1 text-sm font-medium">{prefix}payment method
      <select className={inputStyle} value={values.paymentMethod ?? ""} onChange={(event) => onChange({
        ...values, paymentMethod: (event.target.value || undefined) as SaleClassification["paymentMethod"] | undefined,
      })}>
        {emptyPayment && <option value="">{emptyPayment}</option>}
        {Object.entries(historicalPaymentMethods).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
    <label className="grid min-w-0 gap-1 text-sm font-medium">{prefix}order type
      <select className={inputStyle} value={values.orderType ?? ""} onChange={(event) => onChange({
        ...values, orderType: (event.target.value || undefined) as SaleClassification["orderType"] | undefined,
      })}>
        {emptyOrderType && <option value="">{emptyOrderType}</option>}
        {Object.entries(historicalOrderTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
  </div>;
}

function ParsedSalesPreview({ job, preview, api, busy, editable, overrides, setOverrides }: Pick<ReviewProps, "job" | "api" | "busy"> & {
  preview: ImportPreview;
  editable: boolean;
  overrides: SaleOverrides;
  setOverrides: (update: (current: SaleOverrides) => SaleOverrides) => void;
}) {
  const [page, setPage] = useState({ index: 0, rows: preview.rows });
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [bulk, setBulk] = useState<Partial<SaleClassification>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const count = preview.normalizedCount ?? preview.rows.length;
  const canOverride = editable && page.rows.some(({ sale }) => sale?.classification);
  async function load(index: number) {
    setLoading(true);
    setError("");
    try {
      const { rows } = await api<{ rows: ImportPreview["rows"] }>({ jobId: job.id, preview: String(index), revision: job.revision ?? "" });
      setPage({ index, rows });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to load the preview.");
    } finally {
      setLoading(false);
    }
  }
  function applyBulk() {
    setOverrides((current) => {
      const next = { ...current };
      for (const key of selected) next[key] = {
        ...next[key],
        ...(bulk.paymentMethod ? { paymentMethod: bulk.paymentMethod } : {}),
        ...(bulk.orderType ? { orderType: bulk.orderType } : {}),
      };
      return next;
    });
    setSelected(new Set());
    setBulk({});
  }
  return <div className="space-y-3" role="region" aria-label="Normalized rows" aria-busy={loading}>
    {canOverride && <fieldset disabled={busy || loading} className="space-y-2 rounded-lg border border-slate-200 p-3">
      <legend className="px-1 text-sm font-semibold">Override selected orders</legend>
      <p className="text-sm text-slate-600">Use overrides when you have verified information for the selected orders.</p>
      <ClassificationFields prefix="Bulk " values={bulk} emptyPayment="Leave unchanged" emptyOrderType="Leave unchanged" onChange={setBulk} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" disabled={!selected.size || (!bulk.paymentMethod && !bulk.orderType)} onClick={applyBulk}>Apply to selected</Button>
        <span className="text-sm text-slate-600" aria-live="polite">{selected.size} selected</span>
      </div>
    </fieldset>}
    <ul className="grid gap-3 lg:grid-cols-2" aria-label="Parsed orders">
          {page.rows.map(({ row, branch, record, sale }) => {
            if (!sale) return null;
            const classification = sale.classification;
            const key = classification?.key;
            const values = editable && key ? overrides[key] ?? {} : {};
            const reviewed = editable ? classification?.fromSourceOrDefaults : classification?.values;
            const payment = values.paymentMethod ?? reviewed?.paymentMethod ?? job.options.saleDefaults?.paymentMethod;
            const orderType = values.orderType ?? reviewed?.orderType ?? job.options.saleDefaults?.orderType;
            return <li key={row} className="min-w-0 space-y-3 rounded-lg border border-slate-200 p-3 text-sm">
            <div><p className="break-words font-semibold">{sale.customer || record}{sale.phone && ` · ${sale.phone}`}</p>
              <p className="break-words text-slate-600">{timestamp(sale.occurred)} · {branch} · CSV row {row}</p>
              {sale.phone !== undefined && sale.customer && record !== sale.customer && <p className="break-words text-slate-600">{record}</p>}
            </div>
            <ul className="space-y-1">{sale.items.map((item, index) => <li className="break-words" key={index}>
              {item.name} × {item.quantity} at {formatSaleNpr(item.unitPriceNpr)}
            </li>)}</ul>
            <dl className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-2 sm:grid-cols-3">
              <div><dt>Item subtotal</dt><dd className="font-semibold">{formatSaleNpr(sale.subtotalNpr)}</dd></div>
              <div><dt>Reported total</dt><dd className="font-semibold">{formatSaleNpr(sale.reportedTotalNpr)}</dd></div>
              <div><dt>{sale.phone === undefined ? "Inferred adjustment" : "Discount"}</dt><dd className="font-semibold">{formatSaleNpr(sale.adjustmentNpr)}
                {sale.adjustmentNpr > 0 ? " discount" : sale.adjustmentNpr < 0 ? " increase" : ""}</dd></div>
              {payment && <div><dt>Payment method</dt><dd className="font-semibold">{historicalPaymentMethods[payment]}</dd></div>}
              {orderType && <div><dt>Order type</dt><dd className="font-semibold">{historicalOrderTypes[orderType]}</dd></div>}
            </dl>
            {classification?.alreadyImported && <p className="text-slate-600">Previously imported. This order will be skipped.</p>}
            {editable && classification && key && !classification.alreadyImported && <fieldset disabled={busy || loading} className="space-y-2">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={selected.has(key)} onChange={(event) => {
                  const checked = event.target.checked;
                  setSelected((current) => {
                    const next = new Set(current);
                    if (checked) next.add(key);
                    else next.delete(key);
                    return next;
                  });
                }} />
                Select CSV row {row}
              </label>
              <ClassificationFields prefix="Override " values={values}
                emptyPayment="Use source or default" emptyOrderType="Use source or default" onChange={(nextValues) =>
                  setOverrides((current) => {
                    const next = { ...current };
                    if (nextValues.orderType || nextValues.paymentMethod) next[key] = nextValues;
                    else delete next[key];
                    return next;
                  })} />
            </fieldset>}
          </li>;
          })}
    </ul>
    {count > importPreviewPageSize && <div className="flex flex-wrap items-center gap-2 text-sm">
      <span aria-live="polite">{page.index * importPreviewPageSize + 1}–{page.index * importPreviewPageSize + page.rows.length} of {count} parsed orders</span>
      <Button variant="outline" disabled={busy || loading || page.index === 0} onClick={() => void load(page.index - 1)}>Previous orders</Button>
      <Button variant="outline" disabled={busy || loading || (page.index + 1) * importPreviewPageSize >= count} onClick={() => void load(page.index + 1)}>Next orders</Button>
    </div>}
    {error && <p role="alert" className="text-sm text-rose-900">{error}</p>}
  </div>;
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
