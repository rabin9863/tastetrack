import type { User } from "firebase/auth";
import { doc, getDocFromServer, orderBy, where } from "firebase/firestore";
import { BILLS_COLLECTION, ORDERS_COLLECTION } from "@/constants/firestore";
import { db } from "@/lib/firebase/config";
import { listCoreRecords, type CoreCursor } from "@/services/coreFirestore";
import { toDate } from "@/services/cafeService";
import type { Bill, CheckoutInput, CheckoutResult, HistoricalPaymentMethod, Order, OrderStatus } from "@/types/sales";
import type { FirestoreDate } from "@/types";
import { CoreValidationError } from "@/utils/coreValidation";
import { nepalStartOfDay } from "@/utils/nepalDate";

export interface SalesFilters {
  branchId: string;
  day: string;
  paymentMethod: HistoricalPaymentMethod | "";
  status: OrderStatus | "";
}

export function listSales<T extends Order | Bill>(
  kind: "orders" | "bills", cafeId: string, filters: SalesFilters, cursor: CoreCursor | null,
) {
  const dateField = kind === "orders" ? "createdAt" : "issuedAt";
  const start = filters.day ? nepalStartOfDay(filters.day) : null;
  return listCoreRecords<T>(kind === "orders" ? ORDERS_COLLECTION : BILLS_COLLECTION, cafeId, cursor, [
    where("branchId", "==", filters.branchId),
    ...(kind === "orders" && filters.status ? [where("status", "==", filters.status)] : []),
    ...(filters.paymentMethod ? [where("paymentMethod", "==", filters.paymentMethod)] : []),
    ...(start ? [where(dateField, ">=", start), where(dateField, "<", new Date(start.getTime() + 86_400_000))] : []),
    orderBy(dateField, "desc"),
  ]);
}

export async function readSale<T extends Order | Bill>(kind: "orders" | "bills", cafeId: string, id: string) {
  const record = await getDocFromServer(doc(db, kind === "orders" ? ORDERS_COLLECTION : BILLS_COLLECTION, id));
  const data = record.data();
  return data?.cafeId === cafeId ? { ...data, id: record.id } as T : null;
}

export class SaleSubmissionError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }

  get uncertain() {
    return this.status == null || this.status >= 500;
  }
}

export async function postSale<T>(user: User, path: string, body: object): Promise<T> {
  const token = await user.getIdToken().catch(() => {
    throw new SaleSubmissionError("Could not verify your sign-in. Try again or sign in again.", 401);
  });
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  }).catch(() => {
    throw new SaleSubmissionError("The connection was interrupted. Retry the same action to confirm the result.");
  });
  const data = await response.json().catch(() => {
    throw new SaleSubmissionError("The change could not be confirmed. Retry the same action.");
  });
  if (!response.ok) throw new SaleSubmissionError(data.message ?? "The transaction could not be completed.", response.status);
  return data as T;
}

export function submitCheckout(user: User, input: CheckoutInput) {
  return postSale<CheckoutResult>(user, "/api/sales", input);
}

export function submitOrderCancellation(user: User, order: Order) {
  return postSale<{ orderId: string }>(user, "/api/sales/cancel", {
    cafeId: order.cafeId, branchId: order.branchId, orderId: order.id,
  });
}

const salesDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kathmandu",
});

export function formatSalesDate(value: FirestoreDate) {
  const date = toDate(value);
  return date ? salesDate.format(date) : "—";
}

export function salesReadError(error: unknown, fallback: string) {
  if (error instanceof CoreValidationError) return error.message;
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : "";
  if (code === "permission-denied") return "This record or list couldn’t be opened with your current cafe, branch, or subscription access.";
  if (code === "unavailable" || code === "deadline-exceeded") return "Couldn’t reach Firestore. Check your connection and try again.";
  return fallback;
}
