import { orderBy, where } from "firebase/firestore";
import { CUSTOMERS_COLLECTION } from "@/constants/firestore";
import { createCoreRecord, getCoreRecord, listCoreRecords, updateCoreRecord, type CoreCursor } from "@/services/coreFirestore";
import type { Customer, RecordStatus } from "@/types/coreDomain";
import { option, optionalEmail, optionalPhone, optionalText, recordStatuses, requiredText } from "@/utils/coreValidation";

export type CustomerInput = Pick<Customer, "name" | "phoneNumber" | "email" | "notes">;

function validateCustomer(input: CustomerInput) {
  return {
    name: requiredText(input.name, "a customer name", 100), phoneNumber: optionalPhone(input.phoneNumber),
    email: optionalEmail(input.email), notes: optionalText(input.notes, "notes", 1000),
  };
}

export function createCustomer(cafeId: string, input: CustomerInput) {
  return createCoreRecord(CUSTOMERS_COLLECTION, cafeId, {
    ...validateCustomer(input), userId: null, status: "active", firstVisitAt: null, lastVisitAt: null,
    totalVisits: 0, totalOrders: 0, totalSpentNpr: 0, averageOrderValueNpr: 0, loyaltyPoints: 0,
  });
}

export function updateCustomer(cafeId: string, id: string, input: CustomerInput) {
  return updateCoreRecord(CUSTOMERS_COLLECTION, cafeId, id, validateCustomer(input));
}

export function setCustomerStatus(cafeId: string, id: string, status: RecordStatus) {
  return updateCoreRecord(CUSTOMERS_COLLECTION, cafeId, id, { status: option(status, recordStatuses, "status") });
}

export function getCustomer(cafeId: string, id: string) {
  return getCoreRecord<Customer>(CUSTOMERS_COLLECTION, cafeId, id);
}

export function listCustomers(cafeId: string, status?: RecordStatus, cursor: CoreCursor | null = null) {
  return listCoreRecords<Customer>(CUSTOMERS_COLLECTION, cafeId, cursor, [
    ...(status ? [where("status", "==", status)] : []), orderBy("createdAt", "desc"),
  ]);
}

export async function findCustomerByPhone(
  cafeId: string, phone: string, status?: RecordStatus, cursor: CoreCursor | null = null,
) {
  const normalized = optionalPhone(phone);
  if (!normalized) return { rows: [], next: null };
  return listCoreRecords<Customer>(CUSTOMERS_COLLECTION, cafeId, cursor, [
    where("phoneNumber", "==", normalized), ...(status ? [where("status", "==", status)] : []),
  ]);
}
