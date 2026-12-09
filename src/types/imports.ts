import type { HistoricalOrderType, HistoricalPaymentMethod } from "@/types/sales";

export const importTypes = {
  sales: "Historical sales", customers: "Customers", expenses: "Expenses", inventory: "Inventory movements",
} as const;
export type ImportType = keyof typeof importTypes;

type ImportField = { key: string; label: string; required?: boolean; aliases: string[] };
function field(key: string, label: string, aliases: string, required = false): ImportField {
  return { key, label, required, aliases: aliases.split("|") };
}
const date = field("date", "Date", "date|order_date|sale_date|expense_date|movement_date|transaction_date", true);
const branch = field("branch", "Source branch", "branch|store|location|outlet");
const payment = field("payment", "Payment method", "payment|payment_method|tender|paid_by");
const phone = field("phone", "Customer phone", "phone|customer_phone|phone_number|mobile");
const externalId = field("externalId", "External record ID", "external_id|id|reference|transaction_id");

export const importFields: Record<ImportType, ImportField[]> = {
  sales: [
    date, field("time", "Time", "time|order_time|sale_time"), branch,
    field("order", "Order number", "order_number|order_id|order|transaction_id"),
    field("bill", "Bill number", "bill_number|bill|invoice|invoice_number"),
    field("product", "Product name", "product_name|item|item_name|product|menu_item", true),
    field("sku", "Product SKU", "sku|product_sku"),
    field("category", "Historical category", "category|category_name|product_category"),
    field("quantity", "Quantity", "quantity|qty|units", true),
    field("price", "Unit price (NPR)", "unit_price|rate|price|price_npr", true),
    field("discount", "Discount (NPR)", "discount|discount_amount|discount_npr"),
    field("total", "Reported total (NPR)", "total|net_total|amount|line_total|total_npr"),
    field("cost", "Estimated unit cost (NPR)", "estimated_cost|estimated_unit_cost|unit_cost|cost"),
    field("customer", "Customer name", "customer_name|customer|guest"), phone,
    field("orderType", "Order type", "order_type|fulfillment|service_type"),
    field("table", "Table name", "table_name|table"), payment,
    field("staff", "Staff name", "staff_name|staff|cashier|server"),
  ],
  customers: [
    field("customer", "Customer name", "name|customer_name|customer|guest", true), phone,
    field("email", "Email", "email|customer_email"), externalId,
  ],
  expenses: [
    date, branch, externalId, field("description", "Description", "description|memo|name|details", true),
    field("category", "Expense category", "category|expense_category|type", true),
    field("amount", "Amount (NPR)", "amount|amount_npr|total|cost", true), payment,
  ],
  inventory: [
    date, branch, externalId, field("item", "Inventory item", "inventory_item|item|item_name|ingredient"),
    field("sku", "Inventory SKU", "sku|item_sku"),
    field("movement", "Movement type", "movement_type|movement|type", true),
    field("quantity", "Quantity", "quantity|qty|amount", true),
    field("unit", "Unit", "unit|uom"), field("cost", "Unit cost (NPR)", "unit_cost|cost|rate"),
    field("reason", "Reason", "reason|description|memo|notes"),
  ],
};

export const importDateFormats = ["auto", "YYYY-MM-DD", "YYYY/MM/DD", "DD/MM/YYYY", "MM/DD/YYYY"] as const;
export function simpleSalesColumns(type: ImportType, headers: string[]): Record<string, number> | null {
  if (type !== "sales") return null;
  const names = headers.map((name) => name.trim().toLowerCase().replace(/[\s_-]+/g, " "));
  const required = ["time", "customer", "items", "total"];
  if (!required.every((name) => names.includes(name)) || new Set(names).size !== names.length
    || names.some((name) => !required.includes(name) && name !== "payment method" && name !== "order type")) return null;
  const mapping = Object.fromEntries(required.map((name) => [name, names.indexOf(name)]));
  if (names.includes("payment method")) mapping.payment = names.indexOf("payment method");
  if (names.includes("order type")) mapping.orderType = names.indexOf("order type");
  return mapping;
}

export type SaleClassification = { orderType: HistoricalOrderType; paymentMethod: HistoricalPaymentMethod };
export type SaleOverrides = Record<string, Partial<SaleClassification>>;
export type ImportStatus = "uploaded" | "validating" | "ready" | "importing" | "completed" | "completed_with_errors" | "failed";
export type ReviewOptions = {
  mapping: Record<string, number>;
  dateFormat: typeof importDateFormats[number];
  discountMode: "order" | "line";
  totalMode: "order" | "line";
  createCustomers: boolean;
  aliases: { branch: string; product: string; staff: string };
  saleDefaults?: { branchId: string; orderType?: HistoricalOrderType | ""; paymentMethod?: HistoricalPaymentMethod | "" };
  saleOverrides?: SaleOverrides;
};
export const importIssuePageSize = 20;
export const importPreviewPageSize = 12;
export type ImportIssue = { row: number; status: "error" | "warning"; message: string; source: string };
export type ImportPreview = {
  rows: { row: number; date: string; branch: string; record: string; details: string; sale?: {
    occurred: string; customer: string | null; subtotalNpr: number; reportedTotalNpr: number; adjustmentNpr: number;
    items: { name: string; quantity: number; unitPriceNpr: number }[];
    phone?: string | null;
    classification?: { key: string; values: SaleClassification; fromSourceOrDefaults: SaleClassification; alreadyImported?: boolean };
  } }[];
  normalizedCount?: number;
  issues: ImportIssue[];
  issueCount: number;
  warnings: string[];
  orders: number;
  bills: number;
  customersMatched: number;
  customersToCreate: number;
  productsMatched: number;
  productsUnmatched: number;
  duplicates: number;
  branches: string[];
  from: string | null;
  through: string | null;
};
export type ImportJob = {
  id: string; cafeId: string; branchId: string | null; branchName: string;
  importType: ImportType; fileName: string; status: ImportStatus;
  createdByUserId: string; createdByName: string; confirmedByName: string | null; confirmedByUserId: string | null; createdAt: string; updatedAt: string; completedAt: string | null;
  totalRows: number; validRows: number; invalidRows: number; importedRows: number; skippedRows: number; failedRows: number;
  importedRecords: number; cursor: number; unitCount: number; revision: string | null;
  headers: string[]; options: ReviewOptions; preview: ImportPreview | null; errors: ImportIssue[];
};

export type ImportHistoryEntry = Pick<ImportJob, "id" | "fileName" | "importType" | "branchName" | "status" | "createdAt"
  | "createdByName" | "confirmedByName" | "totalRows" | "importedRows" | "invalidRows" | "failedRows">;
