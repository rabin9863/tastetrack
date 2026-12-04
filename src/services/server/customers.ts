import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { CUSTOMERS_COLLECTION } from "@/constants/firestore";
import {
  customerPhone, duplicatePhoneMessage, initialCustomer, initializePhoneLookup, publicCustomer, readPhoneIdentity, writePhoneIndex,
} from "@/services/server/customerIdentity";
import { authorizeCoreMutation, salesId, SalesRequestError } from "@/services/server/salesAccess";
import type { Customer } from "@/types/coreDomain";
import { option, optionalEmail, optionalPhone, optionalText, recordStatuses, requiredText } from "@/utils/coreValidation";

function text(value: unknown) {
  if (value == null) return "";
  if (typeof value !== "string") throw new SalesRequestError("Enter valid customer details.");
  return value;
}

export function customerRequest(db: Firestore, uid: string, body: unknown) {
  const input = body as Record<string, unknown> | null;
  const cafeId = salesId(input?.cafeId);
  const action = input?.action;
  if (typeof action !== "string" || !["lookup", "create", "update", "status"].includes(action)) throw new SalesRequestError("Choose a customer action.");
  const permission = action === "lookup" ? "customers:view" : action === "create" ? "customers:create" : "customers:manage";
  const customers = db.collection(CUSTOMERS_COLLECTION);

  return db.runTransaction(async (transaction) => {
    await authorizeCoreMutation(transaction, db, uid, cafeId, permission, "customers");
    if (action === "status") {
      const ref = customers.doc(salesId(input?.id));
      const status = option(text(input?.status), recordStatuses, "status");
      const current = (await transaction.get(ref)).data() as Customer | undefined;
      if (current?.cafeId !== cafeId || current.status === "merged") throw new SalesRequestError("Customer not found.", 404);
      const phone = customerPhone(current);
      const identity = phone && status === "active" ? await readPhoneIdentity(transaction, db, cafeId, phone) : null;
      if (identity?.duplicate || (identity?.customer && identity.customer.id !== ref.id)) {
        throw new SalesRequestError(duplicatePhoneMessage, 409);
      }
      if (phone && identity && !identity.index.exists) writePhoneIndex(transaction, identity.index, cafeId, phone, ref.id);
      initializePhoneLookup(transaction, identity?.ready ?? null);
      transaction.update(ref, { status, updatedAt: FieldValue.serverTimestamp() });
      return { id: ref.id };
    }

    const phone = optionalPhone(text(input?.phoneNumber));
    const identity = phone ? await readPhoneIdentity(transaction, db, cafeId, phone) : null;
    if (action === "lookup") {
      if (identity?.duplicate) throw new SalesRequestError(duplicatePhoneMessage, 409);
      return { customer: identity?.customer ? publicCustomer(identity.customer) : null };
    }

    const contact = {
      name: requiredText(text(input?.name), "a customer name", 100), phoneNumber: phone,
      email: optionalEmail(text(input?.email)), notes: optionalText(text(input?.notes), "notes", 1000),
    };
    if (action === "create") {
      const ref = input?.id == null ? customers.doc() : customers.doc(salesId(input.id));
      if (input?.id != null) {
        const replay = (await transaction.get(ref)).data();
        if (replay) {
          if (replay.cafeId !== cafeId || replay.createdByUserId !== uid || replay.status !== "active"
            || !Object.entries(contact).every(([key, value]) => replay[key] === value)) {
            throw new SalesRequestError("This customer request was already used. Reopen the customer form to continue.", 409);
          }
          return { id: ref.id, name: replay.name, existing: false, status: "active", phoneNumber: phone };
        }
      }
      if (identity?.duplicate) throw new SalesRequestError(duplicatePhoneMessage, 409);
      initializePhoneLookup(transaction, identity?.ready ?? null);
      if (identity?.customer) {
        if (phone && !identity.index.exists) writePhoneIndex(transaction, identity.index, cafeId, phone, identity.customer.id);
        if (identity.customer.get("phoneNumber") !== phone || identity.customer.get("normalizedPhone") !== phone) {
          transaction.update(identity.customer.ref, { phoneNumber: phone, normalizedPhone: phone, updatedAt: FieldValue.serverTimestamp() });
        }
        return { id: identity.customer.id, name: identity.customer.get("name"), existing: true,
          status: identity.customer.get("status"), phoneNumber: phone, message: "Customer already exists for this cafe." };
      }
      transaction.create(ref, { ...initialCustomer(cafeId, contact), createdByUserId: uid });
      if (phone && identity) writePhoneIndex(transaction, identity.index, cafeId, phone, ref.id);
      return { id: ref.id, name: contact.name, existing: false, status: "active", phoneNumber: phone };
    }

    const ref = customers.doc(salesId(input?.id));
    const current = (await transaction.get(ref)).data() as Customer | undefined;
    if (current?.cafeId !== cafeId || current.status === "merged") throw new SalesRequestError("Customer not found.", 404);
    const oldPhone = customerPhone(current);
    if (oldPhone !== phone && (identity?.duplicate || (identity?.customer && identity.customer.id !== ref.id))) {
      throw new SalesRequestError("This mobile number is already linked to another customer in this cafe.", 409);
    }
    const old = oldPhone && phone !== oldPhone ? await readPhoneIdentity(transaction, db, cafeId, oldPhone) : null;
    initializePhoneLookup(transaction, identity?.ready ?? old?.ready ?? null);
    if (old?.index.get("customerId") === ref.id) transaction.delete(old.index.ref);
    if (phone && identity && !identity.duplicate && !identity.index.exists) {
      writePhoneIndex(transaction, identity.index, cafeId, phone, ref.id);
    }
    transaction.update(ref, { ...contact, normalizedPhone: phone, updatedAt: FieldValue.serverTimestamp() });
    return { id: ref.id };
  }, action === "lookup" ? { readOnly: true } : undefined);
}
