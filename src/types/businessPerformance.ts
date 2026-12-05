import type { SalesTotals } from "@/types/analytics";
import type { AnalyticsRange } from "@/utils/analyticsView";
import type { PerformanceGranularity } from "@/utils/businessPerformance";

export type PerformanceTotals = {
  netSalesPaisa: number; expensesPaisa: number; netIncomePaisa: number;
  orders: number; averageOrderPaisa: number; cogsPaisa: number | null; grossProfitPaisa: number | null;
};

export type PerformancePoint = {
  key: string; netSalesPaisa: number; expensesPaisa: number; netIncomePaisa: number;
};

export type BusinessPerformanceReport = {
  range: AnalyticsRange | null;
  previousRange: AnalyticsRange | null;
  totals: PerformanceTotals;
  previous: PerformanceTotals | null;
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
