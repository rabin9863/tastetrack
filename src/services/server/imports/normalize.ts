import type { QueryDocumentSnapshot } from "firebase-admin/firestore";
import {
  expenseCategories,
  inventoryUnits,
  movementTypes,
  type ExpenseCategory,
  type InventoryUnit,
  type MovementType,
} from "@/types/coreDomain";
import {
  importDateFormats,
  importFields,
  importPreviewPageSize,
  simpleSalesColumns,
  type ImportIssue,
  type ImportPreview,
  type ImportType,
  type ReviewOptions,
  type SaleClassification,
  type SaleOverrides,
} from "@/types/imports";
import type {
  HistoricalOrderType,
  HistoricalPaymentMethod,
  OrderItemSnapshot,
  OrderType,
  PaymentMethod,
} from "@/types/sales";
import { historicalOrderTypes, historicalPaymentMethods } from "@/types/sales";
import { SalesRequestError } from "@/services/server/salesAccess";
import { historicalSaleTimeIssue } from "@/utils/historicalSaleDate";
import { nepalBusinessPeriod, nepalStartOfDay } from "@/utils/nepalDate";
import { normalizeNepalPhoneNumber } from "@/utils/phone";
import {
  allocateDiscount,
  calculateLineTotal,
  calculateSale,
  MAX_CART_LINES,
  MAX_LINE_QUANTITY,
  nprToPaisa,
} from "@/utils/saleMath";
import { CoreValidationError } from "@/utils/coreValidation";
import { cleanText, digest, normalizedKey, type CsvRow } from "./csv";

type Choice = {
  id: string;
  name: string;
  sku?: string;
  categoryId?: string;
  unit?: InventoryUnit;
  branchIds?: string[];
};
export type References = {
  branch: Choice[];
  product: Choice[];
  staff: Choice[];
  inventory: Choice[];
  customers: Map<string, number>;
};
type Contact = { name: string; phone: string | null; email: string | null };
type Base = {
  key: string;
  branchId: string | null;
  date: string | null;
  row: number;
  rowCount: number;
  externalId: string | null;
};
type Occurred = Base & { date: string; occurred: string };
type Sale = Occurred & {
  kind: "sales";
  branchId: string;
  sourceRows: number[];
  items: (OrderItemSnapshot & {
    categoryNameSnapshot: string | null;
    discountAllocatedNpr: number;
  })[];
  externalOrderNumber: string | null;
  externalBillNumber: string | null;
  originalPaymentMethod: string | null;
  paymentMethod: HistoricalPaymentMethod;
  contact: Contact;
  orderType: HistoricalOrderType;
  tableName: string | null;
  staffName: string;
  staffProfileId: string | null;
  subtotalNpr: number;
  discountNpr: number;
  totalNpr: number;
  historicalAdjustmentNpr?: number;
  createCustomer: boolean;
};
export type ImportRecord =
  | Sale
  | (Base & { kind: "customers"; contact: Contact })
  | (Occurred & {
      kind: "expenses";
      description: string;
      category: ExpenseCategory;
      amountNpr: number;
      paymentMethod: PaymentMethod | null;
      originalPaymentMethod: string | null;
    })
  | (Occurred & {
      kind: "inventory";
      branchId: string;
      inventoryItemId: string;
      unit: InventoryUnit;
      type: MovementType;
      quantityMilli: number;
      quantityDeltaMilli: number;
      unitCostNpr: number | null;
      reason: string | null;
    });

function requireValue(condition: unknown, message: string): asserts condition {
  if (!condition) throw new SalesRequestError(message);
}
export function defaultOptions(
  type: ImportType,
  headers: string[],
  branchId = "",
): ReviewOptions {
  const simple = simpleSalesColumns(type, headers);
  if (simple) return {
    ...defaultOptions(type, []),
    mapping: simple,
    saleDefaults: { branchId, orderType: "unknown", paymentMethod: "unknown" },
  };
  const mapping: ReviewOptions["mapping"] = {};
  const used = new Set<number>();
  for (const field of importFields[type]) {
    const index = headers.findIndex(
      (header, i) =>
        !used.has(i) &&
        field.aliases.some(
          (alias) => normalizedKey(alias) === normalizedKey(header),
        ),
    );
    if (index >= 0) {
      mapping[field.key] = index;
      used.add(index);
    }
  }
  return {
    mapping,
    dateFormat: "auto",
    discountMode: "order",
    totalMode: "order",
    createCustomers: false,
    aliases: { branch: "", product: "", staff: "" },
    ...(type === "sales" ? { saleDefaults: { branchId: "", orderType: "unknown", paymentMethod: "unknown" } } : {}),
  };
}

function classification(input: unknown): Partial<SaleClassification> {
  requireValue(input && typeof input === "object" && !Array.isArray(input), "Enter valid sale classifications.");
  const { orderType, paymentMethod } = input as Partial<SaleClassification>;
  requireValue(orderType === undefined || (typeof orderType === "string" && Object.hasOwn(historicalOrderTypes, orderType)),
    "Choose a supported order type.");
  requireValue(paymentMethod === undefined || (typeof paymentMethod === "string" && Object.hasOwn(historicalPaymentMethods, paymentMethod)),
    "Choose a supported payment method.");
  return {
    ...(orderType === undefined ? {} : { orderType }),
    ...(paymentMethod === undefined ? {} : { paymentMethod }),
  };
}

export function reviewOptions(
  type: ImportType,
  headers: string[],
  input: unknown,
  totalRows: number,
): ReviewOptions {
  const data = input as Partial<ReviewOptions> | null;
  const simple = simpleSalesColumns(type, headers);
  requireValue(
    data && (simple || (typeof data.mapping === "object" && data.mapping && !Array.isArray(data.mapping))),
    "Map the required CSV columns.",
  );
  const mapping: ReviewOptions["mapping"] = {};
  const used = new Set<number>();
  for (const field of simple ? [] : importFields[type]) {
    const index = data.mapping?.[field.key];
    if (index === undefined) {
      requireValue(!field.required, `Map the ${field.label} column.`);
      continue;
    }
    requireValue(
      Number.isInteger(index) &&
        index >= 0 &&
        index < headers.length &&
        !used.has(index),
      "Use each CSV column at most once.",
    );
    used.add(index);
    mapping[field.key] = index;
  }
  requireValue(
    type !== "inventory" ||
      mapping.item !== undefined ||
      mapping.sku !== undefined,
    "Map an inventory item name or SKU.",
  );
  const options = defaultOptions(type, []);
  options.mapping = simple ?? mapping;
  requireValue(
    data.dateFormat && importDateFormats.includes(data.dateFormat),
    "Choose a supported date format.",
  );
  options.dateFormat = data.dateFormat;
  options.discountMode = data.discountMode === "line" ? "line" : "order";
  options.totalMode = data.totalMode === "line" ? "line" : "order";
  options.createCustomers = data.createCustomers === true;
  if (type === "sales") {
    const defaults = data.saleDefaults;
    const branchId = simple ? defaults?.branchId : "";
    requireValue(!simple || (typeof branchId === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(branchId)), "Choose a default branch.");
    // Previously saved uploads can have empty default values.
    const { orderType = "unknown", paymentMethod = "unknown" } = classification({
      orderType: defaults?.orderType === "" ? undefined : defaults?.orderType,
      paymentMethod: defaults?.paymentMethod === "" ? undefined : defaults?.paymentMethod,
    });
    options.saleDefaults = { branchId: branchId ?? "", orderType, paymentMethod };
    if (data.saleOverrides !== undefined) {
      requireValue(data.saleOverrides && typeof data.saleOverrides === "object" && !Array.isArray(data.saleOverrides),
        "Choose valid orders to override.");
      const entries = Object.entries(data.saleOverrides);
      requireValue(entries.length <= totalRows, "Too many orders were selected for overrides.");
      const saleOverrides: SaleOverrides = {};
      for (const [key, value] of entries) {
        requireValue(/^[0-9a-f]{64}$/.test(key), "Choose valid orders to override.");
        const override = classification(value);
        requireValue(override.orderType || override.paymentMethod, "Choose a payment method or order type to override.");
        saleOverrides[key] = override;
      }
      if (entries.length) options.saleOverrides = saleOverrides;
    }
  }
  for (const key of ["branch", "product", "staff"] as const) {
    const aliases = data.aliases?.[key] ?? "";
    requireValue(
      typeof aliases === "string" && aliases.length <= 8000,
      "Keep each value mapping under 8,000 characters.",
    );
    options.aliases[key] = aliases;
  }
  return options;
}

function aliasLinks(text: string, targets: Choice[], field: string) {
  const links = new Map<string, Choice>();
  for (const line of text.split(/\r?\n/).filter((value) => value.trim())) {
    const [source, target, ...extra] = line.split("=").map(cleanText);
    const key = normalizedKey(source);
    requireValue(
      key && target && !extra.length && !links.has(key),
      `Use one source = target mapping per line for ${field}, with unique sources.`,
    );
    const exact = targets.find((opt) => opt.id === target);
    const match =
      exact ??
      unique(
        targets.filter(
          (opt) => normalizedKey(opt.name) === normalizedKey(target),
        ),
      );
    requireValue(
      match,
      `A ${field} mapping target was not found or is ambiguous. Use its exact name or ID.`,
    );
    links.set(key, match);
  }
  return links;
}

function unique<T>(values: T[]) {
  return values.length === 1 ? values[0] : undefined;
}

export function referencesFrom(
  docs: QueryDocumentSnapshot[],
  nameField = "name",
): Choice[] {
  return docs.map((doc) => ({
    id: doc.id,
    name: doc.get(nameField) ?? "",
    sku: doc.get("sku") ?? undefined,
    categoryId: doc.get("categoryId") ?? undefined,
    unit: doc.get("unit") ?? undefined,
    branchIds: doc.get("branchIds") ?? undefined,
  }));
}

function dateTime(
  raw: string,
  time: string,
  format: ReviewOptions["dateFormat"],
) {
  const iso = /^(\d{4})([-/])(\d{1,2})\2(\d{1,2})$/.exec(raw);
  const localized = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
  let parts: string[] | undefined;
  if (
    iso &&
    (format === "auto" ||
      format === (iso[2] === "-" ? "YYYY-MM-DD" : "YYYY/MM/DD"))
  ) {
    parts = [iso[1], iso[3], iso[4]];
  } else if (
    localized &&
    (format === "auto" || format === "DD/MM/YYYY" || format === "MM/DD/YYYY")
  ) {
    const [, a, b, year] = localized;
    requireValue(
      format !== "auto" || Number(a) > 12 || Number(b) > 12,
      "Ambiguous date. Select DD/MM/YYYY or MM/DD/YYYY.",
    );
    const dayFirst =
      format === "DD/MM/YYYY" || (format === "auto" && Number(a) > 12);
    parts = [year, dayFirst ? b : a, dayFirst ? a : b];
  }
  requireValue(
    parts && Number(parts[0]) >= 1987,
    "Enter a valid date from 1987 onward in the selected format.",
  );
  const date = parts.map((part) => part.padStart(2, "0")).join("-");
  const day = nepalStartOfDay(date);
  if (!time) return { date, sourceDate: date, occurred: day.toISOString() };
  const clock =
    /^(\d{1,2}):([0-5]\d)(?::([0-5]\d)(\.\d{1,3})?)?(Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))?$/i.exec(
      time,
    );
  requireValue(
    clock && Number(clock[1]) < 24,
    "Use 24-hour time such as 14:30 or 14:30+05:45.",
  );
  const occurred = new Date(
    `${date}T${clock[1].padStart(2, "0")}:${clock[2]}:${clock[3] ?? "00"}${clock[4] ?? ""}${clock[5]?.toUpperCase() ?? "+05:45"}`,
  );
  requireValue(
    !Number.isNaN(occurred.getTime()),
    "Enter a valid time and offset.",
  );
  return {
    date: nepalBusinessPeriod(occurred).businessDate,
    sourceDate: date,
    occurred: occurred.toISOString(),
  };
}

function simpleSaleTime(raw: string, format: ReviewOptions["dateFormat"]) {
  const stamp = /^(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}\/\d{1,2}\/\d{4})(?:[ T,]+(\d{1,2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?)(?:\s*(AM|PM))?(?:\s*(Z|[+-]\d{2}:?\d{2}))?)?$/i.exec(raw);
  requireValue(stamp, "Use a date and time such as 2026-11-28 14:30.");
  const [, date, clock, meridiem, offset] = stamp;
  let time = clock ?? "";
  if (meridiem) {
    const [hour, ...rest] = time.split(":");
    requireValue(Number(hour) >= 1 && Number(hour) <= 12, "Use an hour from 1 to 12 with AM or PM.");
    const converted = Number(hour) % 12 + (meridiem.toUpperCase() === "PM" ? 12 : 0);
    time = [converted, ...rest].join(":");
  }
  if (offset) time += offset.replace(/^([+-]\d{2})(\d{2})$/, "$1:$2");
  return dateTime(date, time, format);
}

export function simpleSaleContact(raw: string) {
  if (!raw || /^unknown\s*\(\s*unknown\s*\)$/i.test(raw)) return { name: "", phone: null, email: null };
  const suffix = /^(.*?)\s*\(([+\d\s-]+)\)$/.exec(raw);
  if (suffix) {
    const phone = normalizeNepalPhoneNumber(suffix[2]).normalized;
    if (phone) return { name: cleanText(suffix[1]), phone, email: null };
  }
  return { name: raw, phone: null, email: null };
}

function money(value: string, label: string, optional = false) {
  if (!value && optional) return null;
  const number = Number(value.replaceAll(",", ""));
  requireValue(
    /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(value) &&
      number <= 1_000_000_000,
    `${label} must be a nonnegative NPR amount with up to two decimal places.`,
  );
  return nprToPaisa(number) / 100;
}

function saleQuantity(value: string) {
  const amount = Number(value);
  requireValue(
    /^\d+$/.test(value) && amount > 0 && amount <= MAX_LINE_QUANTITY,
    `Enter a whole sale quantity from 1 to ${MAX_LINE_QUANTITY}.`,
  );
  return amount;
}

function requiredText(value: string, label: string, max = 100) {
  requireValue(
    value && value.length <= max,
    `${label} is required and must have at most ${max} characters.`,
  );
  return value;
}

function contactFor(
  get: (key: string) => string,
  standalone: boolean,
): Contact {
  const phone = get("phone");
  const normalized = phone ? normalizeNepalPhoneNumber(phone) : null;
  requireValue(
    !normalized || normalized.isValid,
    "Enter a valid Nepal mobile number.",
  );
  const name = get("customer");
  if (standalone || name) requiredText(name, "Customer name");
  const email = get("email");
  requireValue(
    !email || (email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)),
    "Enter a valid email address.",
  );
  return { phone: normalized?.normalized ?? null, name, email: email || null };
}

const payments: Record<PaymentMethod, string[]> = {
  cash: ["cash"],
  card: ["card", "credit card", "debit card"],
  digital_wallet: [
    "wallet",
    "digital wallet",
    "mobile wallet",
    "manual wallet",
    "esewa",
    "e sewa",
    "khalti",
    "ime pay",
    "fonepay wallet",
  ],
  qr_bank: [
    "qr",
    "qr bank",
    "qr code",
    "bank",
    "bank transfer",
    "bank qr",
    "fonepay",
    "connectips",
    "connect ips",
  ],
};
function knownPaymentFor(raw: string) {
  return (Object.keys(payments) as PaymentMethod[]).find((method) =>
    payments[method].includes(normalizedKey(raw)),
  );
}

function expensePaymentFor(raw: string) {
  if (!raw) return null;
  const value = knownPaymentFor(raw);
  requireValue(
    value,
    "Use a supported payment method (cash, card, wallet, or QR/bank).",
  );
  return value;
}

function orderTypeFor(raw: string): OrderType | null {
  if (!raw) return null;
  const value = normalizedKey(raw);
  if (["dine in", "dinein", "table", "eat in"].includes(value))
    return "dine_in";
  if (
    [
      "takeaway",
      "take away",
      "takeout",
      "take out",
      "pickup",
      "pick up",
      "parcel",
    ].includes(value)
  )
    return "takeaway";
  return null;
}

const missingClassifications = new Set(["unknown", "not recorded", "unknown not recorded", "n a", "na"]);

function matching(choices: Choice[], name: string, sku = "") {
  const bySku = sku
    ? choices.filter(
        (choice) =>
          choice.sku && normalizedKey(choice.sku) === normalizedKey(sku),
      )
    : [];
  return (
    unique(bySku) ??
    unique(
      choices.filter(
        (choice) => name && normalizedKey(choice.name) === normalizedKey(name),
      ),
    )
  );
}

function common<T>(values: (T | null)[], field: string) {
  const found = [
    ...new Set(
      values.filter((value): value is T => value !== null && value !== ""),
    ),
  ];
  requireValue(found.length <= 1, `Grouped sale rows disagree on ${field}.`);
  return found[0] ?? null;
}

function sourceValues(row: CsvRow, options: ReviewOptions, headers: string[]) {
  const safe = [
    "date",
    "time",
    "branch",
    "order",
    "bill",
    "externalId",
    "product",
    "sku",
    "category",
    "quantity",
    "price",
    "amount",
    "discount",
    "total",
    "cost",
    "payment",
    "orderType",
    "item",
    "items",
    "unit",
    "movement",
  ];
  return safe
    .filter((key) => options.mapping[key] !== undefined)
    .map((key) => {
      const col = options.mapping[key];
      return `${headers[col].slice(0, 40)}=${row.cells[col].slice(0, 60)}`;
    })
    .join(" · ")
    .slice(0, 350);
}

type SaleLine = {
  row: CsvRow;
  saleDate: ReturnType<typeof dateTime>;
  branchId: string;
  order: string;
  bill: string;
  time: string;
  contact: Contact;
  originalPayment: string;
  paymentMethod: HistoricalPaymentMethod | null;
  orderType: HistoricalOrderType | null;
  table: string;
  staff: string;
  discount: number | null;
  total: number | null;
  item: Sale["items"][number];
};

export function normalizeRows(input: {
  cafeId: string;
  type: ImportType;
  target: string | null;
  fileHash: string;
  headers: string[];
  rows: CsvRow[];
  options: ReviewOptions;
  refs: References;
}) {
  const { cafeId, type, target, fileHash, headers, rows, options, refs } =
    input;
  const simple = simpleSalesColumns(type, headers);
  const now = new Date();
  const overrides = {
    branch: aliasLinks(
      options.mapping.branch === undefined ? "" : options.aliases.branch,
      refs.branch,
      "branch",
    ),
    product: aliasLinks(options.aliases.product, refs.product, "product"),
    staff: aliasLinks(options.aliases.staff, refs.staff, "staff"),
  };
  const issues: ImportIssue[] = [];
  const warnings: string[] = [];
  const records: ImportRecord[] = [];
  const dates: string[] = [];
  const matchedCustomers = new Set<string>();
  const newCustomers = new Set<string>();
  const matchedProducts = new Set<string>();
  const unmatchedProducts = new Set<string>();
  const invalidRows = new Set<number>();
  const sales: SaleLine[] = [];
  const keys = new Set<string>();
  const previewRows: ImportPreview["rows"] = [];
  function issue(row: CsvRow, status: ImportIssue["status"], message: string) {
    if (status === "error") invalidRows.add(row.row);
    issues.push({
      row: row.row,
      status,
      message,
      source: sourceValues(row, options, headers),
    });
  }
  function sourceClassification<T extends string>(row: CsvRow, raw: string, label: string, parse: (value: string) => T | null | undefined) {
    if (!raw) return null;
    if (missingClassifications.has(normalizedKey(raw))) return "unknown";
    const value = parse(raw);
    if (!value) issue(row, "warning", `Unrecognized ${label}. Review the order and enter an override if you have a verified value.`);
    return value ?? "unknown";
  }
  function add(
    record: ImportRecord,
    label: string,
    details: string,
  ) {
    requireValue(
      !keys.has(record.key),
      "This external record ID is repeated for the same date and branch.",
    );
    keys.add(record.key);
    if (record.date) dates.push(record.date);
    const branch = refs.branch.find(({ id }) => id === record.branchId)?.name ?? "Cafe-wide";
    if (record.kind === "sales") {
      const { orderType, paymentMethod } = record;
      const fromSourceOrDefaults = { orderType, paymentMethod };
      const values = { ...fromSourceOrDefaults, ...options.saleOverrides?.[record.key] };
      Object.assign(record, values);
      previewRows.push({
        row: record.row, date: record.date, branch, record: label, details,
        sale: {
          occurred: record.occurred, customer: record.contact.name || null,
          ...(simple ? {} : { phone: record.contact.phone }),
          subtotalNpr: record.subtotalNpr, reportedTotalNpr: record.totalNpr,
          adjustmentNpr: record.historicalAdjustmentNpr ?? record.discountNpr,
          items: record.items.map(({ name, quantity, unitPriceNpr }) => ({ name, quantity, unitPriceNpr })),
          classification: { key: record.key, values, fromSourceOrDefaults },
        },
      });
    } else {
      previewRows.push({ row: record.row, date: record.date ?? "", branch, record: label, details });
    }
    records.push(record);
  }
  function branchFor(raw: string) {
    if (!raw) return target;
    const resolved =
      overrides.branch.get(normalizedKey(raw)) ??
      refs.branch.find(({ id }) => id === raw) ??
      matching(refs.branch, raw);
    requireValue(
      resolved,
      "Source branch is unknown or ambiguous. Add a branch value mapping.",
    );
    return resolved.id;
  }
  function eventKey(
    branchId: string | null,
    date: string | null,
    externalId: string | null,
    row: number,
    keyType = "external",
  ) {
    return digest(
      cafeId,
      type,
      branchId,
      date,
      externalId ? [keyType, externalId] : ["file", fileHash, row],
    );
  }
  function tallyContact(row: CsvRow, contact: Contact, create: boolean) {
    if (!contact.phone) return;
    if (refs.customers.get(contact.phone) === 1)
      matchedCustomers.add(contact.phone);
    else if ((refs.customers.get(contact.phone) ?? 0) > 1) {
      throw new SalesRequestError("User Already Exists.");
    } else if (create) newCustomers.add(contact.phone);
    else
      issue(
        row,
        "warning",
        "Customer phone was unmatched. The sale will remain unlinked.",
      );
  }
  if (type === "customers")
    warnings.push(
      "Legacy visit and spending summaries are ignored. Historical sales rebuild these totals.",
    );
  if (type === "inventory")
    warnings.push(
      "Movement history updates analytics only. Adjustment quantities are signed changes in the item’s current unit.",
    );
  let missingIdentifiers = false;
  const fallbackPayment = options.saleDefaults?.paymentMethod || "unknown";
  const fallbackOrderType = options.saleDefaults?.orderType || "unknown";
  const simpleBranch = options.saleDefaults?.branchId;
  if (simple) {
    requireValue(simpleBranch && refs.branch.some(({ id }) => id === simpleBranch), "The default branch is unavailable in this cafe.");
    warnings.push("Each row is one order. Sales with a name only retain it on the bill. A valid Nepal mobile number can link a customer.");
  }

  for (const [index, row] of rows.entries()) {
    const get = (key: string) => row.cells[options.mapping[key]] ?? "";
    try {
      if (simple && simpleBranch) {
        const branchId = simpleBranch;
        const originalPaymentMethod = get("payment") || null;
        const paymentMethod = sourceClassification(row, get("payment"), "payment method", knownPaymentFor) ?? fallbackPayment;
        const orderType = sourceClassification(row, get("orderType"), "order type", orderTypeFor) ?? fallbackOrderType;
        const { date, occurred } = simpleSaleTime(row.cells[simple.time], options.dateFormat);
        const timeIssue = historicalSaleTimeIssue(occurred, now);
        if (timeIssue) throw new SalesRequestError(timeIssue);
        const contact = simpleSaleContact(row.cells[simple.customer]);
        if (contact.name) requiredText(contact.name, "Customer name");
        const rawItems = row.cells[simple.items].split("|");
        requireValue(rawItems.length <= MAX_CART_LINES, `Use at most ${MAX_CART_LINES} items per order.`);
        const items: Sale["items"] = rawItems.map((raw) => {
          const parts = /^(.+?)\s+[x×]\s*(\d+)\s*\(\s*(?:(?:Rs\.?|NPR)\s*)?([\d,.]+)\s*\)$/i.exec(raw.trim());
          requireValue(parts, `Malformed item “${raw.trim().slice(0, 120)}”. Use Product x2 (Rs. 165).`);
          const name = requiredText(parts[1].trim(), "Product name");
          const quantity = saleQuantity(parts[2]);
          const unitPriceNpr = money(parts[3], "Unit price")!;
          const choice = overrides.product.get(normalizedKey(name)) ?? matching(refs.product, name);
          const menuItemId = choice?.id ?? `historical-${digest(cafeId, normalizedKey(name), "").slice(0, 32)}`;
          const lineSubtotalNpr = calculateLineTotal(unitPriceNpr, quantity) / 100;
          return { name, quantity, unitPriceNpr, menuItemId, categoryId: choice?.categoryId ?? null,
            categoryNameSnapshot: null, estimatedUnitCostNpr: null, lineSubtotalNpr, lineTotalNpr: lineSubtotalNpr, discountAllocatedNpr: 0 };
        });
        const { subtotalNpr } = calculateSale(items, null);
        const totalNpr = money(row.cells[simple.total].replace(/^(?:Rs\.?|NPR)\s*/i, ""), "Reported total")!;
        const subtotalPaisa = nprToPaisa(subtotalNpr);
        const adjustment = subtotalPaisa - nprToPaisa(totalNpr);
        const gross = items.map(({ lineSubtotalNpr }) => nprToPaisa(lineSubtotalNpr));
        const weights = subtotalPaisa ? gross : items.map(({ quantity }) => quantity);
        const allocations = allocateDiscount(weights, weights.reduce((sum, weight) => sum + weight, 0), Math.abs(adjustment));
        items.forEach((item, index) => {
          const allocation = allocations[index];
          item.discountAllocatedNpr = adjustment > 0 ? allocation / 100 : 0;
          if (adjustment < 0) item.historicalIncreaseAllocatedNpr = allocation / 100;
          item.lineTotalNpr = (gross[index] - Math.sign(adjustment) * allocation) / 100;
        });
        if (items.some(({ menuItemId }) => menuItemId.startsWith("historical-"))) {
          issue(row, "warning", "Unmatched products will use historical-only references.");
        }
        if (adjustment) issue(row, "warning", "The reported total differs from the item subtotal. A historical adjustment reconciles the difference.");
        const createCustomer = Boolean(options.createCustomers && contact.name);
        tallyContact(row, contact, createCustomer);
        for (const { menuItemId } of items) {
          (menuItemId.startsWith("historical-") ? unmatchedProducts : matchedProducts).add(menuItemId);
        }
        add({
          kind: "sales", key: digest(cafeId, "simple-sales", fileHash, index), branchId, date, occurred, row: row.row, rowCount: 1,
          sourceRows: [row.row], externalId: null, externalOrderNumber: null, externalBillNumber: null, items,
          originalPaymentMethod, paymentMethod, orderType, contact, tableName: null, staffName: "", staffProfileId: null,
          subtotalNpr, discountNpr: Math.max(0, adjustment) / 100, totalNpr, historicalAdjustmentNpr: adjustment / 100, createCustomer,
        }, contact.name || "Walk-in", "");
        continue;
      }
      const externalId = get("externalId") || null;
      if (externalId) requiredText(externalId, "External record ID", 150);
      if (type === "customers") {
        const contact = contactFor(get, true);
        tallyContact(row, contact, true);
        if (!contact.phone) newCustomers.add(externalId ?? String(row.row));
        add(
          {
            kind: type,
            key: eventKey(null, null, externalId, row.row),
            branchId: null,
            date: null,
            row: row.row,
            rowCount: 1,
            externalId,
            contact,
          },
          contact.name,
          contact.phone ?? "No phone",
        );
        continue;
      }
      const branchId = branchFor(get("branch"));
      const period = dateTime(get("date"), get("time"), options.dateFormat);
      const base = {
        date: period.date,
        occurred: period.occurred,
        branchId,
        key: eventKey(branchId, period.date, externalId, row.row),
        row: row.row,
        rowCount: 1,
        externalId,
      };
      if (type === "sales") {
        requireValue(
          branchId,
          "Choose a target branch or map a source branch.",
        );
        const product = requiredText(get("product"), "Product name");
        const category = get("category");
        if (category) requiredText(category, "Category", 100);
        const choice =
          overrides.product.get(normalizedKey(product)) ??
          matching(refs.product, product, get("sku"));
        if (choice) matchedProducts.add(choice.id);
        const productId =
          choice?.id ??
          `historical-${digest(cafeId, normalizedKey(product), normalizedKey(get("sku"))).slice(0, 32)}`;
        if (!choice) {
          unmatchedProducts.add(productId);
          issue(
            row,
            "warning",
            "Product will use a historical-only reference.",
          );
        }
        const quantity = saleQuantity(get("quantity"));
        const price = money(get("price"), "Unit price")!;
        const total = calculateLineTotal(price, quantity) / 100;
        const order = get("order");
        const bill = get("bill");
        for (const key of ["order", "bill", "table", "staff"])
          if (get(key)) requiredText(get(key), key, 150);
        sales.push({
          row,
          saleDate: period,
          branchId,
          order,
          bill,
          time: get("time"),
          contact: contactFor(get, false),
          originalPayment: get("payment"),
          paymentMethod: sourceClassification(row, get("payment"), "payment method", knownPaymentFor),
          orderType: sourceClassification(row, get("orderType"), "order type", orderTypeFor),
          table: get("table"),
          staff: get("staff"),
          discount: money(get("discount"), "Discount", true),
          total: money(get("total"), "Reported total", true),
          item: {
            menuItemId: productId,
            name: product,
            categoryId: choice?.categoryId ?? null,
            categoryNameSnapshot: category || null,
            unitPriceNpr: price,
            estimatedUnitCostNpr: money(
              get("cost"),
              "Estimated unit cost",
              true,
            ),
            quantity,
            lineSubtotalNpr: total,
            lineTotalNpr: total,
            discountAllocatedNpr: 0,
          },
        });
      } else if (type === "expenses") {
        const raw = requiredText(get("category"), "Expense category");
        const key = normalizedKey(raw);
        const category =
          (Object.keys(expenseCategories) as ExpenseCategory[]).find(
            (value) =>
              normalizedKey(value) === key ||
              normalizedKey(expenseCategories[value]) === key,
          ) ?? "other";
        if (category === "other" && key !== "other")
          issue(row, "warning", "Unknown expense category will use Other.");
        const description = requiredText(
          get("description"),
          "Description",
          250,
        );
        const amountNpr = money(get("amount"), "Amount")!;
        const originalPaymentMethod = get("payment") || null;
        add(
          {
            ...base,
            kind: type,
            category,
            description,
            amountNpr,
            originalPaymentMethod,
            paymentMethod: expensePaymentFor(get("payment")),
          },
          description,
          `NPR ${amountNpr.toFixed(2)} · ${expenseCategories[category]}`,
        );
      } else {
        requireValue(
          branchId,
          "Choose a target branch or map a source branch.",
        );
        const choice = matching(refs.inventory, get("item"), get("sku"));
        requireValue(
          choice?.unit && inventoryUnits.includes(choice.unit),
          "Inventory item name or SKU must match an existing item with a known unit.",
        );
        const unit = normalizedKey(get("unit"));
        requireValue(
          !unit || unit === choice.unit,
          `Unit must match the inventory item’s unit (${choice.unit}).`,
        );
        if (!unit)
          issue(
            row,
            "warning",
            `No unit supplied. The movement uses ${choice.unit} from the inventory item.`,
          );
        const movement = movementTypes.find(
          (value) => value === normalizedKey(get("movement")),
        );
        requireValue(movement, "Use purchase, usage, waste, or adjustment.");
        const quantity = get("quantity");
        const number = Number(quantity);
        requireValue(
          /^[+-]?\d+(?:\.\d{1,3})?$/.test(quantity) &&
            Math.abs(number) <= 1_000_000 &&
            (movement === "adjustment" ? number !== 0 : number > 0),
          "Use a valid quantity with up to three decimal places. Only adjustments may be negative.",
        );
        const quantityMilli = Math.round(Math.abs(number) * 1000);
        const quantityDeltaMilli = ["usage", "waste"].includes(movement)
          ? -quantityMilli
          : Math.sign(number) * quantityMilli;
        const reason = get("reason");
        if (reason) requiredText(reason, "Reason", 500);
        add(
          {
            ...base,
            branchId,
            kind: type,
            inventoryItemId: choice.id,
            unit: choice.unit,
            type: movement,
            quantityMilli,
            quantityDeltaMilli,
            unitCostNpr: money(get("cost"), "Unit cost", true),
            reason: reason || null,
          },
          choice.name,
          `${movement} · ${number} ${choice.unit}`,
        );
      }
    } catch (error) {
      if (
        !(
          error instanceof SalesRequestError ||
          error instanceof CoreValidationError
        )
      )
        throw error;
      issue(row, "error", error.message);
    }
  }

  const groupKey = (line: SaleLine, id: string) =>
    JSON.stringify([line.branchId, line.saleDate.sourceDate, id]);
  const billToOrders = new Map<string, Set<string>>();
  for (const line of sales) {
    if (line.order && line.bill) {
      const key = groupKey(line, line.bill);
      const orders = billToOrders.get(key) ?? new Set();
      orders.add(line.order);
      billToOrders.set(key, orders);
    }
  }
  const groups = new Map<string, SaleLine[]>();
  for (const line of sales) {
    const orders = billToOrders.get(groupKey(line, line.bill));
    if (orders && orders.size > 1) {
      issue(
        line.row,
        "error",
        "This bill number belongs to multiple orders on the same date and branch.",
      );
      continue;
    }
    const order = line.order || (orders ? [...orders][0] : "");
    const key = groupKey(
      line,
      order
        ? `order:${order}`
        : line.bill
          ? `bill:${line.bill}`
          : `row:${line.row.row}`,
    );
    const group = groups.get(key) ?? [];
    group.push(line);
    groups.set(key, group);
  }
  for (const lines of groups.values()) {
    const first = lines[0];
    try {
      requireValue(
        lines.length <= MAX_CART_LINES,
        `Grouped sales can contain up to ${MAX_CART_LINES} lines.`,
      );
      const externalOrderNumber = common(
        lines.map(({ order }) => order),
        "order number",
      );
      const externalBillNumber = common(
        lines.map(({ bill }) => bill),
        "bill number",
      );
      const externalId = externalOrderNumber ?? externalBillNumber;
      if (!externalId) missingIdentifiers = true;
      const phone = common(
        lines.map(({ contact }) => contact.phone),
        "customer phone",
      );
      const customerName =
        common(
          lines.map(({ contact }) => contact.name),
          "customer name",
        ) ?? "";
      const contact = { phone, name: customerName, email: null };
      const recordedPayments = lines.map(({ paymentMethod }) => paymentMethod);
      const paymentMethod = common(recordedPayments.filter((method) => method !== "unknown"), "payment method")
        ?? (recordedPayments.includes("unknown") ? "unknown" : fallbackPayment);
      const originalPaymentMethod = lines.find((line) => line.paymentMethod === paymentMethod)?.originalPayment || null;
      const recordedOrderTypes = lines.map(({ orderType }) => orderType);
      const orderType = common(recordedOrderTypes.filter((type) => type !== "unknown"), "order type")
        ?? (recordedOrderTypes.includes("unknown") ? "unknown" : fallbackOrderType);
      const tableName = common(
        lines.map(({ table }) => table),
        "table name",
      );
      const staffName =
        common(
          lines.map(({ staff }) => staff),
          "staff name",
        ) ?? "";
      const compatibleStaff = refs.staff.filter(
        ({ branchIds }) =>
          !branchIds?.length || branchIds.includes(first.branchId),
      );
      const staff =
        overrides.staff.get(normalizedKey(staffName)) ??
        matching(compatibleStaff, staffName);
      requireValue(
        !staff || compatibleStaff.includes(staff),
        "Mapped staff profile is not assigned to this branch.",
      );
      if (staffName && !staff)
        issue(
          first.row,
          "warning",
          "Staff name will be retained without linking a staff profile.",
        );
      const time = common(
        lines.map(({ saleDate, time }) => (time ? saleDate.occurred : null)),
        "transaction time",
      );
      const occurred = time ?? first.saleDate.occurred;
      const timeIssue = historicalSaleTimeIssue(occurred, now);
      if (timeIssue) throw new SalesRequestError(timeIssue);
      const items = lines.map(({ item }) => item);
      const maximumCost = items.reduce(
        (sum, item) =>
          sum + nprToPaisa(item.estimatedUnitCostNpr ?? 0) * item.quantity,
        0,
      );
      requireValue(
        Number.isSafeInteger(maximumCost * 2),
        "Total estimated cost exceeds the supported amount.",
      );
      const statedDiscounts = lines.map(({ discount }) => discount);
      const discountNpr =
        options.discountMode === "order"
          ? (common(statedDiscounts, "order discount") ?? 0)
          : statedDiscounts.reduce<number>(
              (sum, value) => sum + nprToPaisa(value ?? 0),
              0,
            ) / 100;
      const totals = calculateSale(
        items,
        discountNpr ? { type: "fixed", value: discountNpr } : null,
      );
      const discounts =
        options.discountMode === "order"
          ? allocateDiscount(
              items.map((item) => nprToPaisa(item.lineSubtotalNpr)),
              nprToPaisa(totals.subtotalNpr),
              nprToPaisa(discountNpr),
            )
          : statedDiscounts.map((value) => nprToPaisa(value ?? 0));
      for (const [index, item] of items.entries()) {
        requireValue(
          discounts[index] <= nprToPaisa(item.lineSubtotalNpr),
          "A line discount exceeds its subtotal.",
        );
        item.discountAllocatedNpr = discounts[index] / 100;
        item.lineTotalNpr =
          (nprToPaisa(item.lineSubtotalNpr) - discounts[index]) / 100;
        if (options.totalMode === "line" && lines[index].total !== null) {
          requireValue(
            lines[index].total === item.lineTotalNpr,
            "A reported line total disagrees with quantity, unit price, and discount.",
          );
        }
      }
      if (options.totalMode === "order") {
        const reported = common(
          lines.map(({ total }) => total),
          "reported order total",
        );
        requireValue(
          reported === null || reported === totals.totalNpr,
          "Reported order total disagrees with quantity, unit price, and discount.",
        );
      }
      requireValue(
        !options.createCustomers ||
          !contact.phone ||
          refs.customers.has(contact.phone) ||
          contact.name,
        "Supply a name to create an unmatched customer, or turn off customer creation.",
      );
      tallyContact(first.row, contact, options.createCustomers);
      const date = time
        ? nepalBusinessPeriod(new Date(time)).businessDate
        : first.saleDate.date;
      add(
        {
          kind: "sales",
          ...totals,
          key: eventKey(
            first.branchId,
            date,
            externalId,
            first.row.row,
            externalOrderNumber ? "order" : "bill",
          ),
          branchId: first.branchId,
          date,
          occurred,
          row: first.row.row,
          rowCount: lines.length,
          sourceRows: lines.map(({ row }) => row.row),
          externalId,
          externalBillNumber,
          externalOrderNumber,
          items,
          originalPaymentMethod,
          paymentMethod,
          orderType,
          contact,
          tableName,
          staffName,
          staffProfileId: staff?.id ?? null,
          createCustomer: options.createCustomers,
        },
        externalId ?? items[0].name,
        `${items
          .map((item) => `${item.quantity} × ${item.name}`)
          .slice(0, 3)
          .join(
            ", ",
          )} · NPR ${totals.totalNpr.toFixed(2)} · ${paymentMethod}${phone ? ` · ${phone}` : ""}`,
      );
    } catch (error) {
      if (
        !(
          error instanceof SalesRequestError ||
          error instanceof CoreValidationError
        )
      )
        throw error;
      for (const { row } of lines) issue(row, "error", error.message);
    }
  }
  if (missingIdentifiers)
    warnings.push(
      "Sales rows without an order or bill ID will create one order per row.",
    );
  requireValue(Object.keys(options.saleOverrides ?? {}).every((key) => keys.has(key)),
    "Some overrides no longer match this preview. Clear them and validate the current mapping again.");
  dates.sort();
  issues.sort((a, b) => a.row - b.row);
  const branchIds = new Set(records.map(({ branchId }) => branchId));
  const branches = refs.branch
    .filter(({ id }) => branchIds.has(id))
    .map(({ name }) => name);
  if (branchIds.has(null)) branches.push("Cafe-wide");
  previewRows.sort((a, b) => a.row - b.row);
  const preview: ImportPreview = {
    rows: previewRows.slice(0, importPreviewPageSize),
    ...(type === "sales" ? { normalizedCount: previewRows.length } : {}),
    issues: issues.slice(0, 20),
    issueCount: issues.length,
    warnings,
    orders: type === "sales" ? records.length : 0,
    bills: type === "sales" ? records.length : 0,
    customersMatched: matchedCustomers.size,
    customersToCreate: newCustomers.size,
    productsMatched: matchedProducts.size,
    productsUnmatched: unmatchedProducts.size,
    duplicates: 0,
    branches,
    from: dates[0] ?? null,
    through: dates.at(-1) ?? null,
  };
  return { records, issues, preview, previewRows, invalidRows: invalidRows.size };
}
