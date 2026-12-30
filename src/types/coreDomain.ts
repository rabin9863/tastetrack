import type { FirestoreDate } from "@/types";

export type RecordStatus = "active" | "inactive";
export type MenuItemStatus = RecordStatus | "out_of_stock";

interface CafeRecord {
  id: string;
  cafeId: string;
  createdAt: FirestoreDate;
  updatedAt: FirestoreDate;
}

export interface Category extends CafeRecord {
  name: string;
  description?: string | null;
  status: RecordStatus;
  sortOrder: number;
}

export interface MenuItem extends CafeRecord {
  categoryId: string;
  name: string;
  description?: string | null;
  sellingPriceNpr: number;
  estimatedCostNpr?: number | null;
  sku?: string | null;
  status: MenuItemStatus;
  imageUrl?: string | null;
  trackInventory: boolean;
}

export interface Customer extends CafeRecord {
  userId?: string | null;
  name: string;
  phoneNumber?: string | null;
  normalizedPhone?: string | null;
  email?: string | null;
  notes?: string | null;
  status: RecordStatus | "merged";
  mergedIntoCustomerId?: string;
  mergedCustomerIds?: string[];
  mergedAt?: FirestoreDate;
  firstVisitAt?: FirestoreDate;
  lastVisitAt?: FirestoreDate;
  totalVisits: number;
  totalOrders: number;
  totalSpentNpr: number;
  averageOrderValueNpr: number;
  loyaltyPoints: number;
}

export interface StaffProfile extends CafeRecord {
  loginState?: "active" | "pending" | "revoked";
  loginInviteExpiresAt?: FirestoreDate;
  pendingLoginRole?: "cafe_staff" | "cafe_admin" | null;
  userId?: string | null;
  displayName: string;
  phoneNumber?: string | null;
  email?: string | null;
  jobTitle?: string | null;
  employmentStatus: RecordStatus;
  defaultBranchId?: string | null;
  branchIds: string[];
  joinedAt?: FirestoreDate;
  avatarUrl?: string | null;
}

export const expenseCategories = {
  ingredients: "Ingredients",
  salary: "Salary",
  rent: "Rent",
  utilities: "Utilities",
  marketing: "Marketing",
  packaging: "Packaging",
  transport: "Transport",
  maintenance: "Maintenance",
  other: "Other",
} as const;
export type ExpenseCategory = keyof typeof expenseCategories;

export type ExpenseInput = Pick<Expense,
  "branchId" | "category" | "description" | "amountNpr" | "paymentMethod" | "notes"
> & { date: string };

export interface Expense extends CafeRecord {
  branchId?: string | null;
  category: ExpenseCategory;
  description: string;
  amountNpr: number;
  expenseDate: FirestoreDate;
  paymentMethod?: string | null;
  notes?: string | null;
  createdByUserId: string;
  updatedByUserId: string;
}

export const inventoryUnits = ["kg", "g", "l", "ml", "piece", "pack", "other"] as const;
export type InventoryUnit = (typeof inventoryUnits)[number];
export const movementTypes = ["purchase", "usage", "waste", "adjustment"] as const;
export type MovementType = (typeof movementTypes)[number];

export interface InventoryItem extends CafeRecord {
  name: string;
  sku?: string | null;
  unit: InventoryUnit;
  reorderLevel?: number | null;
  estimatedUnitCostNpr?: number | null;
  status: RecordStatus;
}

export interface BranchInventory {
  id: string;
  cafeId: string;
  branchId: string;
  inventoryItemId: string;
  currentQuantityMilli: number;
  lastTransactionId: string;
  updatedAt: FirestoreDate;
}

export interface InventoryTransaction {
  id: string;
  cafeId: string;
  branchId: string;
  inventoryItemId: string;
  type: MovementType;
  quantityMilli: number;
  quantityDeltaMilli?: number;
  analyticsOnly?: boolean;
  movementOrigin?: "checkout" | "cancellation";
  unitCostNpr?: number | null;
  reason?: string | null;
  createdByUserId: string;
  occurredAt: FirestoreDate;
  createdAt: FirestoreDate;
}

export interface MenuItemIngredient {
  cafeId: string;
  menuItemId: string;
  inventoryItemId: string;
  quantityRequired: number;
  unit: InventoryUnit;
}
