import type { FirestoreDate } from "@/types";

export const paymentMethods = {
  cash: "Cash",
  digital_wallet: "Digital Wallet",
  qr_bank: "QR / Bank",
  card: "Card",
} as const;

export const orderTypes = { dine_in: "Dine In", takeaway: "Takeaway" } as const;
export const unknownSaleClassification = "Unknown / Not recorded";
export const historicalPaymentMethods = { ...paymentMethods, unknown: unknownSaleClassification } as const;
export const historicalOrderTypes = { ...orderTypes, unknown: unknownSaleClassification } as const;
export const orderStatuses = {
  open: "Open", draft: "Draft", confirmed: "Confirmed", completed: "Completed", cancelled: "Cancelled",
} as const;

export type PaymentMethod = keyof typeof paymentMethods;
export type OrderType = keyof typeof orderTypes;
export type HistoricalPaymentMethod = keyof typeof historicalPaymentMethods;
export type HistoricalOrderType = keyof typeof historicalOrderTypes;
export type OrderStatus = keyof typeof orderStatuses;
export type PaymentStatus = "unpaid" | "paid" | "cancelled";
export type DiscountType = "fixed" | "percentage";

export interface SaleDiscount {
  type: DiscountType;
  value: number;
}

export interface OrderItemSnapshot {
  menuItemId: string;
  name: string;
  categoryId: string | null;
  categoryNameSnapshot?: string | null;
  discountAllocatedNpr?: number;
  historicalIncreaseAllocatedNpr?: number;
  unitPriceNpr: number;
  estimatedUnitCostNpr: number | null;
  quantity: number;
  lineSubtotalNpr: number;
  lineTotalNpr: number;
  addedAt?: FirestoreDate;
  addedByUserId?: string;
}

export interface StockDeduction {
  inventoryItemId: string;
  quantityMilli: number;
}

interface SaleFields {
  id: string;
  source?: "import";
  cafeId: string;
  branchId: string;
  cafeName: string;
  branchName: string;
  customerId: string | null;
  customerName: string | null;
  staffProfileId: string | null;
  staffName: string;
  orderNumber: string;
  orderType: HistoricalOrderType;
  tableId?: string | null;
  tableName?: string | null;
  items: OrderItemSnapshot[];
  itemQuantity: number;
  subtotalNpr: number;
  discountNpr: number;
  historicalAdjustmentNpr?: number;
  totalNpr: number;
  createdAt: FirestoreDate;
}

export interface Order extends SaleFields {
  createdByUserId: string;
  revision?: number;
  customerPhone?: string | null;
  billId?: string | null;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: HistoricalPaymentMethod | null;
  discountType: DiscountType | null;
  discountValue: number | null;
  notes: string | null;
  stockDeductions?: StockDeduction[];
  confirmedAt: FirestoreDate;
  completedAt: FirestoreDate;
  cancelledAt: FirestoreDate;
  updatedAt: FirestoreDate;
}

export interface Bill extends SaleFields {
  receipt?: { address: string | null; phone: string | null; email: string | null; panNumber: string | null };
  orderId: string;
  billNumber: string;
  paymentMethod: HistoricalPaymentMethod;
  paymentStatus: "paid";
  issuedByUserId: string;
  issuedAt: FirestoreDate;
}

export interface CartEntry {
  menuItemId: string;
  quantity: number;
  unitPriceNpr: number;
}

export interface OrderDraft {
  cafeId: string;
  branchId: string;
  items: CartEntry[];
  customerId: string | null;
  orderType: OrderType;
  notes: string | null;
}

export interface CheckoutInput extends OrderDraft {
  checkoutId: string;
  openOrder?: { id: string; revision: number };
  discount: SaleDiscount | null;
  paymentMethod: PaymentMethod;
}

export interface CheckoutResult {
  orderId: string;
  billId: string;
  billNumber: string;
  totalNpr: number;
}
