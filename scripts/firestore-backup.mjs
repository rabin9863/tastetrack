import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { constants, createReadStream, createWriteStream } from "node:fs";
import { copyFile, lstat, mkdir, mkdtemp, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { StringDecoder } from "node:string_decoder";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { applicationDefault } from "firebase-admin/app";

const format = "tastetrack-firestore-logical";
const version = 1;
const cipherName = "aes-256-gcm";
const database = "(default)";
const archiveName = "firestore.enc";
const manifestName = "manifest.json";
const workspace = fileURLToPath(new URL("../", import.meta.url));
const projectPattern = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;
const emulatorProject = /^demo-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const segment = (value) => typeof value === "string" && value.length > 0
  && !value.includes("/") && value !== "." && value !== "..";
const hasPath = (value, parts) => typeof value === "string" && value.split("/").length === parts
  && value.split("/").every(segment);
const inCollection = (path, collection) => hasPath(path, collection.split("/").length + 1)
  && path.slice(0, path.lastIndexOf("/")) === collection;
const object = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const encode = (path) => path.split("/").map(encodeURIComponent).join("/");
const documentsRoot = (id) => "projects/" + id + "/databases/" + database + "/documents";
const json = (value) => JSON.stringify(value, (key, item) =>
  key === "doubleValue" && Object.is(item, -0) ? "-0" : item);

function requireCondition(ok, message) {
  if (!ok) throw new Error(message);
}

async function outsideWorkspace(path, exists) {
  requireCondition(typeof path === "string" && path.length, "Specify a private absolute backup or key path.");
  requireCondition(isAbsolute(path), "Backup and key paths must be absolute.");
  const canonical = exists ? await realpath(path) : join(await realpath(dirname(path)), resolve(path).split("/").at(-1));
  const location = relative(workspace, canonical);
  requireCondition(location.startsWith("../") || isAbsolute(location), "Keep backup files and keys outside the application workspace.");
  requireCondition(!canonical.split("/").includes("public"), "Keep backup files and keys outside public directories.");
  return canonical;
}

async function loadKey(path) {
  const keyPath = await outsideWorkspace(path, true);
  const status = await lstat(keyPath);
  requireCondition(status.isFile() && (status.mode & 0o077) === 0 && status.size <= 48,
    "Use a private file containing a base64-encoded 32-byte key.");
  const text = (await readFile(keyPath, "utf8")).trim();
  const key = Buffer.from(text, "base64");
  requireCondition(key.length === 32 && key.toString("base64") === text, "Invalid encryption key.");
  return key;
}

function firestoreClient(projectId, host, cloudRead) {
  requireCondition(projectPattern.test(projectId ?? ""), "Specify an explicit Firebase project ID.");
  if (cloudRead) {
    requireCondition(!host && !emulatorProject.test(projectId), "Cloud export requires a cloud project and no emulator host.");
  } else {
    requireCondition(emulatorProject.test(projectId) && /^127[.]0[.]0[.]1:[0-9]{1,5}$/.test(host ?? ""),
      "Local export and restore require a disposable demo-* project and a loopback Firestore emulator.");
  }
  const base = (cloudRead ? "https://firestore.googleapis.com" : "http://" + host) + "/v1/" + documentsRoot(projectId);
  const credentials = cloudRead ? applicationDefault() : null;
  async function request(route, body, allowMissing = false) {
    // This transport deliberately has no cloud write operation.
    requireCondition(!cloudRead || !body || route.endsWith(":listCollectionIds"), "Cloud restore is disabled.");
    const token = credentials ? (await credentials.getAccessToken()).access_token : "owner";
    const response = await fetch(base + route, {
      method: body ? "POST" : "GET", redirect: "error", signal: AbortSignal.timeout(30_000),
      headers: { Authorization: "Bearer " + token, ...(body && { "Content-Type": "application/json" }) },
      ...(body && { body: json(body) }),
    });
    if (allowMissing && response.status === 404) return null;
    requireCondition(response.ok, "Firestore request failed with HTTP " + response.status + ".");
    return response.json();
  }
  return { projectId, request };
}

async function* paginate(fetchPage, itemKey) {
  const tokens = new Set();
  let pageToken;
  do {
    const page = await fetchPage(pageToken);
    requireCondition(object(page) && (page[itemKey] === undefined || Array.isArray(page[itemKey])),
      "Invalid Firestore page response.");
    yield* page[itemKey] ?? [];
    pageToken = page.nextPageToken;
    requireCondition(pageToken === undefined || typeof pageToken === "string", "Invalid Firestore page token.");
    if (pageToken) {
      requireCondition(!tokens.has(pageToken), "Repeated Firestore page token.");
      tokens.add(pageToken);
    }
  } while (pageToken);
}

async function collectIds(client, parent, pageSize, readTime) {
  const route = parent ? "/" + encode(parent) + ":listCollectionIds" : ":listCollectionIds";
  const ids = [];
  for await (const id of paginate((pageToken) => client.request(route, { pageSize, pageToken, readTime }), "collectionIds")) {
    requireCondition(segment(id), "Invalid Firestore collection ID.");
    ids.push(id);
  }
  requireCondition(new Set(ids).size === ids.length, "Duplicate collection in Firestore discovery.");
  return ids.sort();
}

async function* snapshot(client, pageSize, readTime) {
  const root = documentsRoot(client.projectId) + "/";
  const roots = await collectIds(client, "", pageSize, readTime);
  const totals = { collections: 0, documents: 0 };
  yield { kind: "header", format, version, projectId: client.projectId, database, readTime, roots };

  async function* collection(path) {
    totals.collections++;
    yield { kind: "collection", path };
    let count = 0;
    const pages = paginate((pageToken) => {
      const query = new URLSearchParams({ pageSize: String(pageSize), showMissing: "true" });
      if (pageToken) query.set("pageToken", pageToken);
      if (readTime) query.set("readTime", readTime);
      return client.request("/" + encode(path) + "?" + query);
    }, "documents");
    for await (const item of pages) {
      requireCondition(typeof item?.name === "string" && item.name.startsWith(root), "Unexpected Firestore document resource.");
      const documentPath = item.name.slice(root.length);
      requireCondition(inCollection(documentPath, path), "Document is outside its discovered collection.");
      const children = await collectIds(client, documentPath, pageSize, readTime);
      const missing = item.createTime === undefined && item.updateTime === undefined && item.fields === undefined;
      if (missing) {
        requireCondition(children.length > 0, "Firestore reported a missing parent without descendants.");
      } else {
        requireCondition(typeof item.createTime === "string" && typeof item.updateTime === "string", "Invalid document timestamps.");
        count++;
        totals.documents++;
      }
      yield { kind: "document", path: documentPath, fields: missing ? null : item.fields ?? {},
        createTime: item.createTime, updateTime: item.updateTime, children };
      for (const child of children) yield* collection(documentPath + "/" + child);
    }
    yield { kind: "collectionEnd", path, count };
  }

  for (const path of roots) yield* collection(path);
  yield { kind: "footer", ...totals };
}

export async function exportArchive(client, dir, key, {pageSize = 100, readTime = null} = {}) {
  await mkdir(dir, { mode: 0o700 });
  const nonce = randomBytes(12);
  const cipher = createCipheriv(cipherName, key, nonce);
  const hash = createHash("sha256");
  const checksum = new Transform({
    transform(chunk, _encoding, done) {
      hash.update(chunk);
      done(null, chunk);
    },
  });
  const lines = Readable.from((async function* () {
    for await (const item of snapshot(client, pageSize, readTime)) yield json(item) + "\n";
  })());
  await pipeline(lines, cipher, checksum, createWriteStream(join(dir, archiveName), { flags: "wx", mode: 0o600 }));
  const metadata = {
    format, version, cipher: cipherName, nonce: nonce.toString("hex"),
    tag: cipher.getAuthTag().toString("hex"), sha256: hash.digest("hex"),
  };
  const summary = await verifyRecords(records(join(dir, archiveName), metadata, key));
  await writeFile(join(dir, manifestName + ".partial"), json(metadata) + "\n", { mode: 0o600, flag: "wx" });
  await rename(join(dir, manifestName + ".partial"), join(dir, manifestName));
  return summary;
}

async function* records(file, metadata, key) {
  const decipher = createDecipheriv(cipherName, key, Buffer.from(metadata.nonce, "hex"));
  decipher.setAuthTag(Buffer.from(metadata.tag, "hex"));
  const hash = createHash("sha256");
  const decoder = new StringDecoder("utf8");
  let pending = "";
  for await (const chunk of createReadStream(file)) {
    hash.update(chunk);
    pending += decoder.write(decipher.update(chunk));
    let end;
    while ((end = pending.indexOf("\n")) >= 0) {
      yield JSON.parse(pending.slice(0, end));
      pending = pending.slice(end + 1);
    }
  }
  requireCondition(hash.digest("hex") === metadata.sha256, "Backup ciphertext checksum does not match.");
  requireCondition(decoder.end(decipher.final()) + pending === "", "Backup ended in a partial record.");
}

function validValue(value) {
  if (!object(value)) return false;
  const keys = Object.keys(value);
  if (keys.length !== 1) return false;
  const key = keys[0];
  const payload = value[key];
  switch (key) {
    case "nullValue": return payload === null || payload === "NULL_VALUE";
    case "booleanValue": return typeof payload === "boolean";
    case "integerValue": return typeof payload === "string" && /^-?\d+$/.test(payload);
    case "doubleValue": return typeof payload === "number" || ["-0", "NaN", "Infinity", "-Infinity"].includes(payload);
    case "timestampValue": return typeof payload === "string" && Number.isFinite(Date.parse(payload));
    case "stringValue":
    case "bytesValue":
    case "referenceValue": return typeof payload === "string";
    case "geoPointValue": return object(payload)
      && [payload.latitude ?? 0, payload.longitude ?? 0].every(Number.isFinite);
    case "arrayValue": return object(payload) && Array.isArray(payload.values ?? []) && (payload.values ?? []).every(validValue);
    case "mapValue": return object(payload) && validFields(payload.fields ?? {});
    default: return false;
  }
}

function validFields(fields) {
  return object(fields) && Object.values(fields).every(validValue);
}

async function verifyRecords(items) {
  const frames = [];
  const expected = new Set();
  const seenCollections = new Set();
  let header;
  let footer;
  let documents = 0;
  function expectCollections(parent, ids) {
    requireCondition(Array.isArray(ids) && ids.every(segment) && new Set(ids).size === ids.length, "Invalid collection discovery record.");
    for (const id of ids) expected.add(parent ? parent + "/" + id : id);
  }
  for await (const entry of items) {
    requireCondition(object(entry) && !footer, "Unexpected record after the backup footer.");
    if (!header) {
      requireCondition(entry.kind === "header" && entry.format === format && entry.version === version
        && projectPattern.test(entry.projectId ?? "") && entry.database === database
        && (entry.readTime === null || (typeof entry.readTime === "string" && Number.isFinite(Date.parse(entry.readTime)))),
      "Invalid backup header.");
      header = entry;
      expectCollections("", entry.roots);
      continue;
    }
    const current = frames.at(-1);
    if (entry.kind === "collection") {
      requireCondition(expected.delete(entry.path) && !seenCollections.has(entry.path)
        && (current ? entry.path.slice(0, entry.path.lastIndexOf("/")) === current.lastDocument : segment(entry.path)),
      "Unexpected or duplicate collection in backup.");
      seenCollections.add(entry.path);
      frames.push({ path: entry.path, count: 0, seenDocuments: new Set(), lastDocument: null });
    } else if (entry.kind === "document") {
      requireCondition(current && inCollection(entry.path, current.path) && !current.seenDocuments.has(entry.path)
        && (entry.fields === null ? entry.children?.length > 0 && entry.createTime === undefined && entry.updateTime === undefined
          : validFields(entry.fields) && typeof entry.createTime === "string" && typeof entry.updateTime === "string"),
      "Invalid or duplicate document in backup.");
      expectCollections(entry.path, entry.children);
      current.seenDocuments.add(entry.path);
      current.lastDocument = entry.path;
      if (entry.fields !== null) {
        current.count++;
        documents++;
      }
    } else if (entry.kind === "collectionEnd") {
      requireCondition(current?.path === entry.path && current.count === entry.count, "Backup collection count mismatch.");
      frames.pop();
    } else {
      requireCondition(entry.kind === "footer" && !frames.length && !expected.size
        && entry.documents === documents && entry.collections === seenCollections.size, "Incomplete backup or collection discovery mismatch.");
      footer = entry;
    }
  }
  requireCondition(header && footer, "Backup has no complete authenticated footer.");
  return { projectId: header.projectId, readTime: header.readTime, documents, collections: seenCollections.size };
}

async function loadManifest(dir) {
  const body = JSON.parse(await readFile(join(dir, manifestName), "utf8"));
  requireCondition(body?.format === format && body.version === version && body.cipher === cipherName
    && /^[0-9a-f]{24}$/.test(body.nonce) && /^[0-9a-f]{32}$/.test(body.tag) && /^[0-9a-f]{64}$/.test(body.sha256),
  "Backup manifest is invalid.");
  return body;
}

export async function verifyArchive(dir, key) {
  const metadata = await loadManifest(dir);
  return verifyRecords(records(join(dir, archiveName), metadata, key));
}

export async function restoreArchive(client, dir, key) {
  const metadata = await loadManifest(dir);
  const scratch = await mkdtemp(join(await outsideWorkspace(tmpdir(), true), "tastetrack-encrypted-"));
  try {
    const archive = join(scratch, archiveName);
    await copyFile(join(dir, archiveName), archive, constants.COPYFILE_EXCL);
    const summary = await verifyRecords(records(archive, metadata, key));
    requireCondition(summary.projectId !== client.projectId, "Restore requires an isolated project ID.");
    const source = documentsRoot(summary.projectId) + "/";
    const destination = documentsRoot(client.projectId) + "/";
    let created = 0;
    for await (const entry of records(archive, metadata, key)) {
      if (entry.kind !== "document" || entry.fields === null) continue;
      const fields = JSON.parse(json(entry.fields), (name, value) =>
        name === "referenceValue" && typeof value === "string" && value.startsWith(source)
          ? destination + value.slice(source.length) : value);
      const path = "/" + encode(entry.path);
      let current = await client.request(path, undefined, true);
      if (!current) {
        await client.request(":commit", {writes: [{
          update: { name: destination + entry.path, fields }, currentDocument: { exists: false },
        }]});
        created++;
        current = await client.request(path, undefined, true);
      }
      requireCondition(current && isDeepStrictEqual(JSON.parse(json(current.fields ?? {})), fields),
        "Restore document differs from the backup. Existing data was not overwritten.");
    }
    return { ...summary, created, unchanged: summary.documents - created };
  } finally {
    // The scratch directory contains only the encrypted copy created by this process.
    await rm(scratch, { recursive: true, force: true });
  }
}

async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    project: { type: "string" }, dir: { type: "string" }, "key-file": { type: "string" },
    "page-size": { type: "string" }, "cloud-read": { type: "boolean" },
  }});
  const [action] = positionals;
  requireCondition(positionals.length === 1 && ["export", "verify", "restore"].includes(action),
    "Use export, verify or restore with --dir and --key-file; supply --project for export or emulator restore.");
  requireCondition(!values["cloud-read"] || action === "export", "Cloud mode is available only for logical export.");
  const dir = await outsideWorkspace(values.dir, action !== "export");
  const key = await loadKey(values["key-file"]);
  try {
    if (action === "verify") return console.log(JSON.stringify(await verifyArchive(dir, key)));
    const client = firestoreClient(values.project, process.env.FIRESTORE_EMULATOR_HOST, values["cloud-read"]);
    if (action === "restore") return console.log(JSON.stringify(await restoreArchive(client, dir, key)));
    const pageSize = Number(values["page-size"] ?? 100);
    requireCondition(Number.isInteger(pageSize) && pageSize >= 1 && pageSize <= 200, "Page size must be between 1 and 200.");
    // One shared timestamp for cloud snapshots. Firestore rejects stale or unavailable snapshots.
    const readTime = values["cloud-read"] ? new Date(Date.now() - 5_000).toISOString() : null;
    console.log(JSON.stringify(await exportArchive(client, dir, key, {pageSize, readTime})));
  } finally {
    key.fill(0);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    // Avoid emitting document contents, paths, credential paths or request details.
    const message = error instanceof SyntaxError ? "Invalid backup JSON or command arguments."
      : /^Firestore request failed with HTTP \d+[.]$/.test(error.message) ? error.message
        : "Backup operation failed. Check the operation mode, permissions, key, archive integrity and target.";
    console.error(message);
    process.exitCode = 1;
  });
}
