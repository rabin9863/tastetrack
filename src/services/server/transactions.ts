import type { Firestore, Transaction } from "firebase-admin/firestore";

export async function runIdempotentTransaction<T>(db: Firestore, operation: (transaction: Transaction) => Promise<T>) {
  try {
    return await db.runTransaction(operation);
  } catch (error) {
    // Lock contention can close the transaction before the SDK receives a retryable status.
    if (error && typeof error === "object" && "code" in error && error.code === 3
      && "details" in error && error.details === "Transaction is invalid or closed.") return db.runTransaction(operation);
    throw error;
  }
}
