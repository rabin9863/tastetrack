import { randomUUID } from "node:crypto";
import { FieldPath, FieldValue, Timestamp, type DocumentReference, type QueryDocumentSnapshot, type Firestore, type Transaction } from "firebase-admin/firestore";
import {
  BRANCHES_COLLECTION, CUSTOMERS_COLLECTION, INVENTORY_ITEMS_COLLECTION, MENU_ITEMS_COLLECTION, STAFF_PROFILES_COLLECTION,
} from "@/constants/firestore";
import { customerIdentityScanLimit, customerPhone, legacyCustomerPhones, legacyPhoneValues, phoneLookupState } from "@/services/server/customerIdentity";
import { authorizeImport, salesId, SalesRequestError } from "@/services/server/salesAccess";
import { runIdempotentTransaction } from "@/services/server/transactions";
import { importIssuePageSize as issuePageSize, importPreviewPageSize, importTypes, simpleSalesColumns, type ImportHistoryEntry, type ImportIssue, type ImportJob, type ImportType, type ReviewOptions } from "@/types/imports";
import { normalizeNepalPhoneNumber } from "@/utils/phone";
import { cleanText, digest, readCsv, type CsvRow } from "./csv";
import { defaultOptions, normalizeRows, referencesFrom, reviewOptions, simpleSaleContact, type ImportRecord } from "./normalize";
import { sourceFingerprint, sourceMarkers, writeImportRecord } from "./write";

const historySize = 20;
const processingSize = 12;
const segmentBytes = 180_000;
const maxReferenceCount = 5000;
const fiveMinutes = 300_000;
const rawRetention = 30 * 24 * 60 * 60 * 1000;

type StoredJob = Omit<ImportJob, "id" | "createdAt" | "updatedAt" | "completedAt"> & {
  fileHash: string; createdAt: Timestamp; updatedAt: Timestamp; completedAt: Timestamp | null;
  rawParts: number; part: number; offset: number; validationStartedAt: Timestamp | null;
};

function publicJob(id: string, stored: StoredJob): ImportJob {
  return {
    id, cafeId: stored.cafeId, branchId: stored.branchId, branchName: stored.branchName, importType: stored.importType,
    fileName: stored.fileName, createdByUserId: stored.createdByUserId, createdByName: stored.createdByName,
    confirmedByName: stored.confirmedByName, confirmedByUserId: stored.confirmedByUserId, status: stored.status,
    createdAt: stored.createdAt.toDate().toISOString(), updatedAt: stored.updatedAt.toDate().toISOString(),
    completedAt: stored.completedAt?.toDate().toISOString() ?? null,
    totalRows: stored.totalRows, validRows: stored.validRows, invalidRows: stored.invalidRows, importedRows: stored.importedRows,
    skippedRows: stored.skippedRows, failedRows: stored.failedRows, importedRecords: stored.importedRecords, cursor: stored.cursor, unitCount: stored.unitCount,
    revision: stored.revision, headers: stored.headers, options: stored.options, preview: stored.preview, errors: stored.errors,
  };
}

const jobs = (db: Firestore) => db.collection("importJobs");
const raw = (job: DocumentReference) => job.collection("importRaw");
const stage = (job: DocumentReference, revision: string) => job.collection("reviews").doc(revision);
const finished = (status: ImportJob["status"]) => status === "completed" || status === "completed_with_errors";

function segments<T>(values: T[]) {
  const parts: string[] = [];
  let entries: string[] = [];
  let size = 2;
  for (const value of values) {
    const entry = JSON.stringify(value);
    const bytes = Buffer.byteLength(entry) + 1;
    if (entries.length && size + bytes > segmentBytes) {
      parts.push(`[${entries.join(",")}]`);
      size = 2;
      entries = [];
    }
    entries.push(entry);
    size += bytes;
  }
  if (entries.length) parts.push(`[${entries.join(",")}]`);
  return parts;
}

function jobState(snapshot: { data(): FirebaseFirestore.DocumentData | undefined }, cafeId: string): StoredJob {
  const data = snapshot.data() as StoredJob | undefined;
  if (data?.cafeId !== cafeId) throw new SalesRequestError("Import job was not found.", 404);
  return data;
}

function reportContext(record: ImportRecord) {
  const rows = record.kind === "sales" && record.sourceRows.length > 1 ? `CSV lines ${record.sourceRows.join(", ")}` : "";
  return [record.externalId, rows].filter(Boolean).join(" · ").slice(0, 350);
}

function getBranch(transaction: Transaction, db: Firestore, cafeId: string, branchId: string) {
  return transaction.get(db.collection(BRANCHES_COLLECTION).doc(branchId)).then((branch) => {
    if (branch.get("cafeId") !== cafeId) throw new SalesRequestError("The branch is unavailable in this cafe.", 403);
    return branch.get("name") as string;
  });
}

async function readJob(db: Firestore, uid: string, cafeId: string, job: DocumentReference) {
  return db.runTransaction(async (transaction) => {
    await authorizeImport(transaction, db, uid, cafeId);
    return jobState(await transaction.get(job), cafeId);
  }, { readOnly: true });
}

export async function uploadImport(db: Firestore, uid: string, request: Request) {
  const url = new URL(request.url);
  const cafeId = salesId(url.searchParams.get("cafeId"));
  const selected = url.searchParams.get("branchId");
  const branchId = selected ? salesId(selected) : null;
  const type = url.searchParams.get("type");
  if (!type || !Object.hasOwn(importTypes, type)) throw new SalesRequestError("Choose a supported import type.");
  const importType = type as ImportType;
  if (importType === "customers" && branchId) throw new SalesRequestError("Customer imports belong to the cafe.");
  const fileName = cleanText(url.searchParams.get("fileName") ?? "").split(/[\\/]/).at(-1) ?? "";
  if (!/^[^/\\]{1,180}\.csv$/i.test(fileName)) throw new SalesRequestError("Choose a .csv file with a short file name.", 415);

  async function scope(transaction: Transaction) {
    const actor = await authorizeImport(transaction, db, uid, cafeId);
    const branchName = branchId ? await getBranch(transaction, db, cafeId, branchId)
      : importType === "customers" ? "Cafe-wide" : importType === "expenses" ? "From CSV or cafe-wide" : "From CSV";
    return { actor, branchName };
  }
  await db.runTransaction(scope, { readOnly: true });
  const parsed = await readCsv(request);
  const parts = segments(parsed.rows);
  const ref = jobs(db).doc();
  await db.runTransaction(async (transaction) => {
    const { actor, branchName } = await scope(transaction);
    const now = Timestamp.now();
    const record: StoredJob = {
      cafeId, branchId, branchName, importType, fileName, fileHash: parsed.fileHash, rawParts: parts.length,
      createdByUserId: uid, createdByName: actor.userName || uid, confirmedByName: null, confirmedByUserId: null, createdAt: now, updatedAt: now, completedAt: null,
      status: "uploaded", headers: parsed.headers, options: defaultOptions(importType, parsed.headers, branchId ?? ""),
      preview: null, errors: [], totalRows: parsed.rows.length, validRows: 0, invalidRows: 0,
      importedRows: 0, importedRecords: 0, skippedRows: 0, failedRows: 0, unitCount: 0, cursor: 0, revision: null, part: 0, offset: 0,
      validationStartedAt: null,
    };
    transaction.create(ref, record);
    for (const [index, json] of parts.entries()) {
      transaction.create(raw(ref).doc(String(index)), { json, expiresAt: Timestamp.fromMillis(now.toMillis() + rawRetention) });
    }
  });
  return { job: publicJob(ref.id, await readJob(db, uid, cafeId, ref)) };
}

function blocks<T>(items: T[], size: number) {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) result.push(items.slice(index, index + size));
  return result;
}

async function loadReferences(db: Firestore, cafeId: string, job: StoredJob, rows: CsvRow[], options: ReviewOptions) {
  async function references(collection: string, use: boolean, name?: string) {
    if (!use) return [];
    const snapshot = await db.collection(collection).where("cafeId", "==", cafeId)
      .select(name ?? "name", "sku", "categoryId", "unit", "branchIds").limit(maxReferenceCount + 1).get();
    if (snapshot.size > maxReferenceCount) throw new SalesRequestError(`This cafe has too many ${collection} records to review a CSV in one job.`);
    return referencesFrom(snapshot.docs, name);
  }
  const { importType } = job;
  const simple = simpleSalesColumns(importType, job.headers);
  const phoneIndex = options.mapping.phone;
  const phones = new Set(rows.flatMap(({ cells }) => {
    const phone = simple ? simpleSaleContact(cells[simple.customer]).phone
      : cells[phoneIndex] ? normalizeNepalPhoneNumber(cells[phoneIndex]).normalized : null;
    return phone ? [phone] : [];
  }));
  async function customerCounts() {
    const counts = new Map<string, number>();
    if (!phones.size) return counts;
    const recordPhones = (docs: QueryDocumentSnapshot[]) => {
      for (const customer of docs) {
        const phone = customerPhone(customer.data());
        if (phone && phones.has(phone) && customer.get("status") !== "merged") counts.set(phone, (counts.get(phone) ?? 0) + 1);
      }
    };
    const state = await phoneLookupState(db, cafeId).get();
    if (state.get("exactLookupReady") !== true) {
      const legacy = await legacyCustomerPhones(db, cafeId).get();
      if (legacy.size > customerIdentityScanLimit) throw new SalesRequestError("Finish the phone index migration before reviewing this import.", 409);
      recordPhones(legacy.docs);
    } else {
      for (const page of blocks(blocks([...phones], 7), 8)) {
        const matches = await Promise.all(page.map((keys) => db.collection(CUSTOMERS_COLLECTION)
          .where("cafeId", "==", cafeId).where("phoneNumber", "in", keys.flatMap(legacyPhoneValues))
          .select("phoneNumber", "normalizedPhone", "status").get()));
        for (const set of matches) recordPhones(set.docs);
      }
    }
    return counts;
  }
  const [branch, product, staff, inventory, customers] = await Promise.all([
    references(BRANCHES_COLLECTION, importType !== "customers"), references(MENU_ITEMS_COLLECTION, importType === "sales"),
    references(STAFF_PROFILES_COLLECTION, importType === "sales" && !simple, "displayName"),
    references(INVENTORY_ITEMS_COLLECTION, importType === "inventory"), customerCounts(),
  ]);
  const selected = options.saleDefaults?.branchId || job.branchId;
  if (selected && !branch.some(({ id }) => id === selected)) throw new SalesRequestError("The selected branch is no longer available.", 403);
  return { branch, product, staff, inventory, customers };
}

async function validate(db: Firestore, uid: string, cafeId: string, job: DocumentReference, requested: unknown, expectedRevision: unknown) {
  const revision = randomUUID();
  const { stored, options } = await db.runTransaction(async (transaction) => {
    await authorizeImport(transaction, db, uid, cafeId);
    const stored = jobState(await transaction.get(job), cafeId);
    if (stored.status === "importing" || finished(stored.status)) throw new SalesRequestError("This import was already confirmed.", 409);
    if (expectedRevision !== undefined && expectedRevision !== stored.revision) {
      throw new SalesRequestError("The import review has changed. Reopen the job and review the latest version.", 409);
    }
    if (stored.status === "validating" && Date.now() - (stored.validationStartedAt?.toMillis() ?? 0) < fiveMinutes) {
      throw new SalesRequestError("Validation is already running for this job.", 409);
    }
    const options = reviewOptions(stored.importType, stored.headers, requested, stored.totalRows);
    if (options.saleDefaults?.branchId) await getBranch(transaction, db, cafeId, options.saleDefaults.branchId);
    transaction.update(job, { status: "validating", revision, options, preview: null, errors: [], validRows: 0, invalidRows: 0,
      validationStartedAt: Timestamp.now(), updatedAt: FieldValue.serverTimestamp() });
    return { stored, options };
  });
  try {
    const blobs = await db.getAll(...Array.from({ length: stored.rawParts }, (_, index) => raw(job).doc(String(index))));
    if (blobs.some((blob) => !blob.exists)) throw new SalesRequestError("This upload has expired. Upload the CSV again.", 409);
    const rows: CsvRow[] = blobs.flatMap((blob) => JSON.parse(blob.get("json")));
    const refs = await loadReferences(db, cafeId, stored, rows, options);
    const simple = simpleSalesColumns(stored.importType, stored.headers);
    const fileHash = simple ? digest(rows.map(({ cells }) => [cells[simple.time], cells[simple.customer], cells[simple.items], cells[simple.total]])) : stored.fileHash;
    const result = normalizeRows({ cafeId, type: stored.importType, target: stored.branchId, fileHash,
      headers: stored.headers, rows, options, refs });
    const issues = result.issues;
    let invalidRows = result.invalidRows;
    const seen = new Set<string>();
    const salePreviews = new Map(result.previewRows.flatMap(({ sale }) =>
      sale?.classification ? [[sale.classification.key, sale.classification] as const] : []));
    const toCheck = result.records.map((record) => ({ record, markers: sourceMarkers(db, cafeId, record) }));
    for (const entries of blocks(toCheck, 150)) {
      const markerRefs = [...new Map(entries.flatMap(({ markers }) => markers).map((ref) => [ref.id, ref])).values()];
      const prior = new Map((await db.getAll(...markerRefs)).filter((record) => record.exists).map((record) => [record.id, record]));
      for (const { record, markers } of entries) {
        const matched = markers.flatMap((marker) => prior.get(marker.id) ?? []);
        const clash = markers.some((marker) => seen.has(marker.id)) || matched.some((doc) =>
          doc.get("fingerprint") !== sourceFingerprint(record) || doc.get("sourceId") !== matched[0].get("sourceId"));
        if (clash) {
          invalidRows += record.rowCount;
          issues.push({ row: record.row, status: "error", message: "This source ID was already used with different values or is repeated in this file.",
            source: reportContext(record) });
        } else if (matched.length) {
          result.preview.duplicates += record.rowCount;
          if (record.kind === "sales") {
            result.preview.orders--;
            result.preview.bills--;
            const classification = salePreviews.get(record.key);
            if (classification) classification.alreadyImported = true;
          }
          issues.push({ row: record.row, status: "warning", message: "Already imported; this record will be skipped.", source: reportContext(record) });
        }
        for (const marker of markers) seen.add(marker.id);
      }
    }
    issues.sort((a, b) => a.row - b.row);
    result.preview.issues = issues.slice(0, issuePageSize);
    result.preview.issueCount = issues.length;
    const review = stage(job, revision);
    const parts = invalidRows ? [] : segments(result.records);
    const report = blocks(issues, issuePageSize);
    const previews = stored.importType === "sales" ? blocks(result.previewRows.slice(importPreviewPageSize), importPreviewPageSize) : [];
    await db.runTransaction(async (transaction) => {
      await authorizeImport(transaction, db, uid, cafeId);
      const current = jobState(await transaction.get(job), cafeId);
      if (current.revision !== revision || current.status !== "validating") throw new SalesRequestError("The job changed during validation.", 409);
      // Reports can exceed a single Firestore transaction's size or write budget.
      transaction.update(job, { status: "validating", updatedAt: FieldValue.serverTimestamp() });
    });
    const staged = [
      ...parts.map((json, index) => ({ ref: review.collection("importRecords").doc(String(index)), json })),
      ...report.map((values, index) => ({ ref: review.collection("importReports").doc(String(index)), json: JSON.stringify(values) })),
      ...previews.map((values, index) => ({ ref: review.collection("importReports").doc(`preview-${index + 1}`), json: JSON.stringify(values) })),
    ];
    for (const group of blocks(staged, 30)) {
      const batch = db.batch();
      for (const { ref, json } of group) batch.set(ref, { json });
      await batch.commit();
    }
    await db.runTransaction(async (transaction) => {
      await authorizeImport(transaction, db, uid, cafeId);
      const current = jobState(await transaction.get(job), cafeId);
      if (current.revision !== revision || current.status !== "validating") throw new SalesRequestError("The job changed during validation.", 409);
      transaction.update(job, { status: invalidRows ? "failed" : "ready", preview: result.preview,
        invalidRows, validRows: stored.totalRows - invalidRows, unitCount: invalidRows ? 0 : result.records.length,
        validationStartedAt: null, updatedAt: FieldValue.serverTimestamp() });
    });
  } catch (error) {
    await db.runTransaction(async (transaction) => {
      const current = jobState(await transaction.get(job), cafeId);
      if (current.revision === revision && current.status === "validating") {
        transaction.update(job, { status: "failed", errors: [{ row: 0, status: "error",
          message: error instanceof SalesRequestError ? error.message : "Validation was interrupted. Retry validation.", source: "" }],
          validationStartedAt: null, updatedAt: FieldValue.serverTimestamp() });
      }
    });
    if (!(error instanceof SalesRequestError)) throw error;
  }
  return { job: publicJob(job.id, await readJob(db, uid, cafeId, job)) };
}

async function confirm(db: Firestore, uid: string, cafeId: string, job: DocumentReference, request: Record<string, unknown>) {
  if (request.confirmed !== true || typeof request.revision !== "string") throw new SalesRequestError("Confirm the reviewed import before starting.");
  await db.runTransaction(async (transaction) => {
    const actor = await authorizeImport(transaction, db, uid, cafeId);
    const stored = jobState(await transaction.get(job), cafeId);
    if (stored.revision !== request.revision) throw new SalesRequestError("Reload and confirm the latest reviewed data.", 409);
    if (stored.status === "importing" || finished(stored.status)) return;
    if (stored.status !== "ready" || stored.invalidRows || !stored.unitCount) {
      throw new SalesRequestError("Resolve validation errors before confirming the import.", 409);
    }
    transaction.update(job, { status: "importing", confirmedByName: actor.userName || uid, confirmedByUserId: uid, updatedAt: FieldValue.serverTimestamp() });
  });
  return { job: publicJob(job.id, await readJob(db, uid, cafeId, job)) };
}

async function processChunk(db: Firestore, uid: string, cafeId: string, job: DocumentReference) {
  let stored = await readJob(db, uid, cafeId, job);
  if (finished(stored.status)) return { job: publicJob(job.id, stored) };
  if (stored.status !== "importing" || !stored.revision) throw new SalesRequestError("Confirm the reviewed import before processing.", 409);
  const review = stage(job, stored.revision);
  let part = -1;
  let records: ImportRecord[] = [];
  for (let index = 0; index < processingSize && stored.status === "importing"; index++) {
    if (stored.part !== part) {
      part = stored.part;
      const snapshot = await review.collection("importRecords").doc(String(part)).get();
      if (!snapshot.exists) throw new SalesRequestError("The reviewed records are unavailable.", 409);
      records = JSON.parse(snapshot.get("json"));
    }
    const record = records[stored.offset];
    if (!record) throw new SalesRequestError("The reviewed record is unavailable.", 409);
    const expected = stored.cursor;
    const atEnd = stored.offset + 1 === records.length;
    async function advance(failure?: SalesRequestError) {
      return runIdempotentTransaction(db, async (transaction) => {
        const actor = await authorizeImport(transaction, db, uid, cafeId);
        const current = jobState(await transaction.get(job), cafeId);
        if (current.cursor !== expected || current.status !== "importing") return current;
        let outcome: "imported" | "skipped" | "failed" = "failed";
        if (!failure) {
          const branchName = record.branchId ? await getBranch(transaction, db, cafeId, record.branchId).catch((error) => {
            if (error instanceof SalesRequestError) throw new SalesRequestError("A reviewed branch is no longer available.", 409);
            throw error;
          }) : "Cafe-wide";
          outcome = await writeImportRecord(transaction, db, {
            jobId: job.id, cafeId, cafeName: actor.cafeName, branchName, uid,
          }, record);
        }
        const cursor = current.cursor + 1;
        const done = cursor === current.unitCount;
        const failedRows = current.failedRows + (outcome === "failed" ? record.rowCount : 0);
        const completedAt = done ? Timestamp.now() : null;
        const status = done ? (failedRows ? "completed_with_errors" : "completed") : "importing";
        const next: StoredJob = { ...current, status, cursor, completedAt, updatedAt: Timestamp.now(), failedRows,
          importedRows: current.importedRows + (outcome === "imported" ? record.rowCount : 0),
          importedRecords: current.importedRecords + (outcome === "imported" ? 1 : 0),
          skippedRows: current.skippedRows + (outcome === "skipped" ? record.rowCount : 0),
          part: atEnd ? current.part + 1 : current.part, offset: atEnd ? 0 : current.offset + 1,
          errors: failure && current.errors.length < issuePageSize ? [...current.errors, { row: record.row, status: "error",
            message: failure.message, source: reportContext(record) }] : current.errors,
        };
        if (failure) transaction.create(review.collection("failures").doc(String(expected)), {
          row: record.row, status: "error", message: failure.message, source: reportContext(record),
        });
        transaction.update(job, { status, cursor, completedAt, updatedAt: FieldValue.serverTimestamp(), failedRows,
          importedRows: next.importedRows, importedRecords: next.importedRecords, skippedRows: next.skippedRows, part: next.part, offset: next.offset, errors: next.errors });
        return next;
      });
    }
    try {
      stored = await advance();
    } catch (error) {
      if (!(error instanceof SalesRequestError) || error.status !== 409) throw error;
      stored = await advance(error);
    }
  }
  return { job: publicJob(job.id, stored) };
}

export async function importAction(db: Firestore, uid: string, body: unknown) {
  const request = body as Record<string, unknown> | null;
  const cafeId = salesId(request?.cafeId);
  const job = jobs(db).doc(salesId(request?.jobId));
  switch (request?.action) {
    case "validate": return validate(db, uid, cafeId, job, request.options, request.revision);
    case "confirm": return confirm(db, uid, cafeId, job, request);
    case "process": return processChunk(db, uid, cafeId, job);
    default: throw new SalesRequestError("Choose a valid import action.");
  }
}

export async function readImports(db: Firestore, uid: string, request: Request) {
  const query = new URL(request.url).searchParams;
  const cafeId = salesId(query.get("cafeId"));
  const id = query.get("jobId");
  if (id) {
    const ref = jobs(db).doc(salesId(id));
    const stored = await readJob(db, uid, cafeId, ref);
    const previewPage = query.get("preview");
    if (previewPage !== null && stored.revision && stored.preview) {
      const requestedRevision = query.get("revision");
      if (requestedRevision !== null && requestedRevision !== stored.revision) {
        throw new SalesRequestError("The import review has changed. Reopen the job and review the latest version.", 409);
      }
      const index = Number(previewPage);
      if (!Number.isInteger(index) || index < 0 || index >= Math.ceil((stored.preview.normalizedCount ?? 0) / importPreviewPageSize)) {
        throw new SalesRequestError("The preview page is unavailable.", 404);
      }
      if (index === 0) return { rows: stored.preview.rows };
      const report = await stage(ref, stored.revision).collection("importReports").doc(`preview-${index}`).get();
      if (!report.exists) throw new SalesRequestError("The preview page is unavailable.", 404);
      return { rows: JSON.parse(report.get("json")) };
    }
    const page = query.get("issues");
    if (page !== null && stored.revision && stored.preview) {
      const index = Number(page);
      if (!Number.isInteger(index) || index < 0 || index >= Math.ceil(stored.preview.issueCount / issuePageSize)) {
        throw new SalesRequestError("The report page is unavailable.", 404);
      }
      const report = await stage(ref, stored.revision).collection("importReports").doc(String(index)).get();
      return { issues: JSON.parse(report.get("json") ?? "[]") as ImportIssue[] };
    }
    const failureCursor = query.get("afterFailure");
    if (failureCursor !== null && stored.revision && stored.failedRows) {
      const failures = stage(ref, stored.revision).collection("failures");
      const collection = failures.orderBy(FieldPath.documentId()).limit(issuePageSize + 1);
      const snapshot = await (failureCursor ? collection.startAfter(salesId(failureCursor)) : collection).get();
      return { issues: snapshot.docs.slice(0, issuePageSize).map((doc) => doc.data() as ImportIssue),
        next: snapshot.size > issuePageSize ? snapshot.docs[issuePageSize - 1].id : null };
    }
    return { job: publicJob(id, stored) };
  }
  const cursor = query.get("after");
  return db.runTransaction(async (transaction) => {
    await authorizeImport(transaction, db, uid, cafeId);
    let list = jobs(db).where("cafeId", "==", cafeId).orderBy("createdAt", "desc").limit(historySize + 1);
    if (cursor) {
      const after = await transaction.get(jobs(db).doc(salesId(cursor)));
      jobState(after, cafeId);
      list = list.startAfter(after);
    }
    const page = await transaction.get(list);
    const entries: ImportHistoryEntry[] = page.docs.slice(0, historySize).map((doc) => {
      const { id, fileName, importType, branchName, status, createdAt, createdByName, confirmedByName,
        totalRows, importedRows, invalidRows, failedRows } = publicJob(doc.id, doc.data() as StoredJob);
      const branches = (doc.data() as StoredJob).preview?.branches ?? [];
      return { id, fileName, importType, branchName: branches.length > 1 ? `${branches.length} scopes` : branches[0] ?? branchName, status, createdAt, createdByName, confirmedByName, totalRows, importedRows, invalidRows, failedRows };
    });
    return { jobs: entries,
      next: page.size > historySize ? page.docs[historySize - 1].id : null };
  }, { readOnly: true });
}
