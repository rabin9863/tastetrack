import { orderBy, where } from "firebase/firestore";
import { CUSTOMERS_COLLECTION } from "@/constants/firestore";
import { auth } from "@/lib/firebase/config";
import { getCoreRecord, listCoreRecords, type CoreCursor } from "@/services/coreFirestore";
import { submitCoreMutation } from "@/services/coreMutations";
import type { Customer, RecordStatus } from "@/types/coreDomain";

type CustomerInput = Pick<Customer, "name" | "phoneNumber" | "email" | "notes">;

interface CustomerCreated {
  id: string;
  name: string;
  status: RecordStatus;
  phoneNumber: string | null;
  existing: boolean;
  message?: string;
}

export const submitCustomer = <T,>(body: object, path: "/api/customers" | "/api/customers/remediation" = "/api/customers") =>
  submitCoreMutation<T>(auth.currentUser?.uid ?? "", path, body);

export function createCustomer(cafeId: string, input: CustomerInput, id: string) {
  return submitCustomer<CustomerCreated>({ cafeId, id, action: "create", ...input });
}

export function updateCustomer(cafeId: string, id: string, input: CustomerInput) {
  return submitCustomer({ cafeId, id, action: "update", ...input });
}

export function setCustomerStatus(cafeId: string, id: string, status: RecordStatus) {
  return submitCustomer({ cafeId, id, action: "status", status });
}

export function getCustomer(cafeId: string, id: string) {
  return getCoreRecord<Customer>(CUSTOMERS_COLLECTION, cafeId, id);
}

export function listCustomers(cafeId: string, status?: RecordStatus, cursor: CoreCursor | null = null) {
  return listCoreRecords<Customer>(CUSTOMERS_COLLECTION, cafeId, cursor, [
    status ? where("status", "==", status) : where("status", "in", ["active", "inactive"]),
    orderBy("createdAt", "desc"),
  ]);
}

export async function findCustomerByPhone(cafeId: string, phoneNumber: string, status?: RecordStatus) {
  const { customer } = await submitCustomer<{ customer: Customer | null }>({ cafeId, phoneNumber, action: "lookup" });
  return { rows: customer && (!status || customer.status === status) ? [customer] : [], next: null };
}
