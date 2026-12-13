import type { FirestoreDate } from "@/types";
import type { ExpenseCategory } from "@/types/coreDomain";
import type { HistoricalPaymentMethod } from "@/types/sales";

export interface AnalyticsScope {
  cafeId: string;
  branchId: string | null;
}

interface Aggregate extends AnalyticsScope {
  id: string;
  updatedAt: FirestoreDate;
}

export interface SalesTotals {
  grossSalesPaisa: number;
  netSalesPaisa: number;
  discountPaisa: number;
  historicalIncreasePaisa: number;
  orderCount: number;
  billCount: number;
  itemQuantity: number;
  discountedOrderCount: number;
  fixedDiscountOrderCount: number;
  percentageDiscountOrderCount: number;
  dineInOrderCount: number;
  takeawayOrderCount: number;
  dineInSalesPaisa: number;
  takeawaySalesPaisa: number;
  unknownOrderTypeCount: number;
  unknownOrderTypeSalesPaisa: number;
  customerLinkedOrderCount: number;
  walkInOrderCount: number;
  payments: Partial<Record<HistoricalPaymentMethod, { salesPaisa: number; orderCount: number }>>;
}

export interface DailyAnalytics extends Aggregate, SalesTotals {
  businessDate: string;
  dayOfWeekNumber: number;
  dayOfWeek: string;
  createdAt: FirestoreDate;
}

export interface MonthlyAnalytics extends Aggregate, SalesTotals {
  businessMonth: string;
  createdAt: FirestoreDate;
}

export interface HourlyAnalytics extends Aggregate {
  businessDate: string;
  hourKey: string;
  hour: number;
  orderCount: number;
  netSalesPaisa: number;
  itemQuantity: number;
}

export interface ProductAnalytics extends Aggregate {
  menuItemId: string;
  categoryId: string | null;
  nameSnapshot: string;
  unitsSold: number;
  orderCount: number;
  revenuePaisa: number;
  discountAllocatedPaisa: number;
  estimatedCostPaisa: number;
  estimatedProfitPaisa: number;
  unknownCostUnits: number;
  firstSoldAt: FirestoreDate;
  lastSoldAt: FirestoreDate;
  createdAt: FirestoreDate;
}

export interface CustomerAnalytics extends Aggregate {
  customerId: string;
  totalOrders: number;
  totalVisits: number;
  totalSpentPaisa: number;
  totalDiscountReceivedPaisa: number;
  dineInOrders: number;
  takeawayOrders: number;
  unknownOrderTypeOrders?: number;
  firstVisitAt: FirestoreDate;
  lastVisitAt: FirestoreDate;
}

export interface StaffAnalytics extends Aggregate {
  staffProfileId: string;
  lastSaleByUserId: string;
  orderCount: number;
  netSalesPaisa: number;
  itemQuantity: number;
  discountPaisa: number;
  dineInOrders: number;
  takeawayOrders: number;
  unknownOrderTypeOrders?: number;
  firstSaleAt: FirestoreDate;
  lastSaleAt: FirestoreDate;
}

export interface InventoryAnalytics extends Aggregate {
  inventoryItemId: string;
  purchasedQuantityMilli: number;
  usedQuantityMilli: number;
  wastedQuantityMilli: number;
  adjustmentQuantityMilli: number;
  restoredQuantityMilli: number;
  purchaseCostPaisa: number;
  wasteCostPaisa: number;
  purchaseWithoutCostQuantityMilli: number;
  wasteWithoutCostQuantityMilli: number;
  lastMovementAt: FirestoreDate;
}

export interface ProfitAnalytics extends Aggregate {
  periodType: "daily" | "monthly";
  periodKey: string;
  revenuePaisa: number;
  estimatedFoodCostPaisa: number;
  estimatedGrossProfitPaisa: number;
  unknownCostUnits: number;
  totalExpensePaisa: number;
  expenseByCategoryPaisa?: Partial<Record<ExpenseCategory, number>>;
  // Legacy stored field for net sales less recorded expenses.
  estimatedOperatingResultPaisa: number;
}

export interface AnalyticsRecords {
  daily: DailyAnalytics;
  monthly: MonthlyAnalytics;
  hourly: HourlyAnalytics;
  products: ProductAnalytics;
  customers: CustomerAnalytics;
  staff: StaffAnalytics;
  inventory: InventoryAnalytics;
  profit: ProfitAnalytics;
}

export interface CanonicalCustomerActivity {
  id: string;
  name: string;
  lastVisitAt: string | null;
  totalOrders: number;
  totalVisits: number;
  totalSpentPaisa: number;
}

export interface CustomerAnalyticsSummary {
  customerCount: number;
  totalSpentPaisa: number;
  visits: number;
  returningCount: number;
  unresolved: number;
}
