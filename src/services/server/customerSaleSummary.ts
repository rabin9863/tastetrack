import { FieldValue, type Timestamp } from "firebase-admin/firestore";
import type { Customer } from "@/types/coreDomain";
import { divideRounded, nprToPaisa } from "@/utils/saleMath";
import { eventTimeBounds } from "./analytics/records";
import { SalesRequestError } from "./salesAccess";

export function customerSaleSummary(customer: Partial<Customer>, totalNpr: number, historicalTime?: Timestamp) {
  const totalOrders = (customer.totalOrders ?? 0) + 1;
  const totalVisits = (customer.totalVisits ?? 0) + 1;
  const spent = nprToPaisa(customer.totalSpentNpr ?? 0) + nprToPaisa(totalNpr);
  if (!Number.isSafeInteger(spent * 2) || !Number.isSafeInteger(totalOrders) || totalOrders < 1
    || !Number.isSafeInteger(totalVisits) || totalVisits < 1) {
    throw new SalesRequestError("This customer’s order summary needs to be corrected first.", 409);
  }
  const now = FieldValue.serverTimestamp();
  const dates = historicalTime ? eventTimeBounds(historicalTime, customer.firstVisitAt, customer.lastVisitAt) : null;
  return { totalOrders, totalVisits, totalSpentNpr: spent / 100, averageOrderValueNpr: divideRounded(BigInt(spent), totalOrders) / 100,
    firstVisitAt: dates?.first ?? customer.firstVisitAt ?? now, lastVisitAt: dates?.last ?? now, updatedAt: now };
}
