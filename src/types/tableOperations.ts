import type { FirestoreDate } from "@/types";
import type { OrderDraft } from "@/types/sales";

export const tableStatuses = {
  available: "Available",
  occupied: "Occupied",
  reserved: "Reserved",
  disabled: "Disabled",
} as const;

export type TableStatus = keyof typeof tableStatuses;

export interface TableSummary {
  itemQuantity: number;
  totalNpr: number;
  customerName: string | null;
  openedAt: FirestoreDate;
}

export interface CafeTable {
  id: string;
  cafeId: string;
  branchId: string;
  name: string;
  code: string | null;
  capacity: number | null;
  sortOrder: number;
  status: TableStatus;
  activeOrderId: string | null;
  activeOrderSummary?: TableSummary | null;
  createdAt: FirestoreDate;
  updatedAt: FirestoreDate;
}

export type TableFields = Pick<CafeTable, "name" | "code" | "capacity" | "sortOrder">;

export interface SaveOpenOrderInput extends OrderDraft {
  id: string;
  mutationId: string;
  revision: number;
  tableId: string | null;
}

export interface SaveOpenOrderResult {
  id: string;
  revision: number;
}
