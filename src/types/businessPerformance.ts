import type { SalesTotals } from "@/types/analytics";
import type { AnalyticsRange } from "@/utils/analyticsView";
import type { PerformanceGranularity } from "@/utils/businessPerformance";
import type { CostReconciliation } from "@/utils/financialReconciliation";

export type PerformanceTotals = {
  netSalesPaisa: number; expensesPaisa: number; salesLessExpensesPaisa: number;
  orders: number; averageOrderPaisa: number; foodCostPaisa: number | null; grossProfitPaisa: number | null;
};

export type PerformancePoint = {
  key: string; netSalesPaisa: number; expensesPaisa: number; salesLessExpensesPaisa: number;
};

export type BusinessPerformanceReport = {
  range: AnalyticsRange | null;
  previousRange: AnalyticsRange | null;
  totals: PerformanceTotals;
  previous: PerformanceTotals | null;
  cost: CostReconciliation | null;
  granularity: PerformanceGranularity;
  trend: PerformancePoint[];
  sales: SalesTotals;
  bestSales: { key: string; netSalesPaisa: number } | null;
  highestExpense: { key: string; expensesPaisa: number } | null;
  bestProduct: { name: string; units: number } | null;
  topCustomer: { name: string; revenuePaisa: number } | null;
  dailyExpenseBuckets: boolean;
  reconciledHourly: boolean;
};
