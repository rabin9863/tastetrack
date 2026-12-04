import { createHash } from "node:crypto";
import { SalesRequestError } from "@/services/server/salesAccess";

export type CsvRow = { row: number; cells: string[] };
const maxColumns = 64;
const maxCellLength = 1000;

function limit(value: string | undefined, fallback: number, max: number) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? Math.min(number, max) : fallback;
}

export const importLimits = {
  bytes: limit(process.env.IMPORT_MAX_BYTES, 2 * 1024 * 1024, 3 * 1024 * 1024),
  rows: limit(process.env.IMPORT_MAX_ROWS, 2500, 5000),
};

export function digest(...parts: unknown[]) {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

export function cleanText(value: string) {
  return value.normalize("NFC").replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim();
}

export function normalizedKey(value: string) {
  return cleanText(value).normalize("NFKC").toLowerCase().replace(/[\s_\-./]+/g, " ").trim();
}

export async function readCsv(request: Request) {
  const mime = request.headers.get("content-type")?.split(";")[0]?.toLowerCase();
  if (!mime || !["text/csv", "application/csv", "text/plain", "application/vnd.ms-excel", "application/octet-stream"].includes(mime)) {
    throw new SalesRequestError("Choose a UTF-8 CSV file.", 415);
  }
  const tooLarge = () => new SalesRequestError(`The CSV exceeds the ${importLimits.bytes.toLocaleString("en")} byte limit.`, 413);
  if (Number(request.headers.get("content-length")) > importLimits.bytes) throw tooLarge();
  const reader = request.body?.getReader();
  if (!reader) throw new SalesRequestError("Choose a CSV file.");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const chunks: string[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > importLimits.bytes) {
        await reader.cancel();
        throw tooLarge();
      }
      chunks.push(decoder.decode(value, { stream: true }));
    }
    chunks.push(decoder.decode());
  } catch (error) {
    if (error instanceof SalesRequestError) throw error;
    throw new SalesRequestError("The CSV could not be read as UTF-8.");
  } finally {
    reader.releaseLock();
  }
  const csv = chunks.join("");
  return { ...parseCsv(csv), fileHash: digest(csv) };
}

function parseCsv(csv: string) {
  const rows: CsvRow[] = [];
  let headers: string[] | undefined;
  let cells: string[] = [];
  let cell = "";
  let quoted = false;
  let closed = false;
  let line = 1;
  let row = 1;
  const malformed = () => new SalesRequestError(`Malformed CSV quoting near line ${line}.`);
  function finishCell() {
    if (cells.length >= maxColumns || cell.length > maxCellLength) {
      throw new SalesRequestError(`Line ${row} exceeds ${maxColumns} columns or ${maxCellLength} characters in a cell.`);
    }
    cells.push(cleanText(cell));
    cell = "";
    closed = false;
  }
  function finishRow() {
    finishCell();
    if (cells.some(Boolean)) {
      if (!headers) {
        if (cells.some((header) => !header)) throw new SalesRequestError("Give every CSV column a header.");
        headers = cells;
      } else {
        if (cells.length !== headers.length) throw new SalesRequestError(`Line ${row} has ${cells.length} columns. Expected ${headers.length}.`);
        if (rows.length >= importLimits.rows) throw new SalesRequestError(`The CSV exceeds ${importLimits.rows} data rows.`, 413);
        rows.push({ row, cells });
      }
    }
    cells = [];
  }
  for (let index = 0; index < csv.length; index++) {
    const char = csv[index];
    if (char === "\0") throw new SalesRequestError("The CSV contains binary data.");
    if (quoted) {
      if (char === '"') {
        if (csv[index + 1] === '"') { cell += '"'; index++; }
        else { quoted = false; closed = true; }
      } else {
        cell += char;
        if (char === "\n" || (char === "\r" && csv[index + 1] !== "\n")) line++;
      }
    } else if (char === ",") finishCell();
    else if (char === "\n" || char === "\r") {
      finishRow();
      if (char === "\r" && csv[index + 1] === "\n") index++;
      row = ++line;
    } else if (closed) throw malformed();
    else if (char === '"' && cell === "") quoted = true;
    else if (char === '"') throw malformed();
    else cell += char;

    if (cell.length > maxCellLength) throw new SalesRequestError(`A cell on line ${row} exceeds ${maxCellLength} characters.`);
  }
  if (quoted) throw malformed();
  if (cell || cells.length || closed) finishRow();
  if (!headers || !rows.length) throw new SalesRequestError("Include a header and at least one data row.");
  return { headers, rows };
}
