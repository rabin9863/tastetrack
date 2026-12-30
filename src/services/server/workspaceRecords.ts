import { FieldValue, type Firestore, type Transaction } from "firebase-admin/firestore";
import type { PlanLimit, SubscriptionPlan } from "@/config/plans";
import { BRANCHES_COLLECTION, CAFES_COLLECTION, ORDERS_COLLECTION, TABLES_COLLECTION } from "@/constants/firestore";
import { authorizeWorkspaceChange, salesId, SalesRequestError } from "@/services/server/salesAccess";
import { runIdempotentTransaction } from "@/services/server/transactions";
import { optionalEmail, optionalPhone, optionalText, requiredText } from "@/utils/coreValidation";

export function textField(input: unknown, key: string): string | null {
  const value = (input as Record<string, unknown> | null)?.[key];
  if (value == null) return null;
  if (typeof value !== "string") throw new SalesRequestError("Enter valid workspace details.");
  return value;
}

function addressFields(input: unknown) {
  return {
    address: optionalText(textField(input, "address"), "an address", 250),
    province: optionalText(textField(input, "province"), "a province", 60),
    district: optionalText(textField(input, "district"), "a district", 100),
    municipality: optionalText(textField(input, "municipality"), "a municipality", 100),
  };
}

function contactFields(input: unknown) {
  return {
    name: requiredText(textField(input, "name") ?? "", "a name", 100),
    phone: optionalPhone(textField(input, "phone")),
    ...addressFields(input),
  };
}

export function workspaceAudit(
  transaction: Transaction, db: Firestore, cafeId: string, actorId: string, action: string, targetId: string,
  details: Record<string, unknown> = {},
) {
  transaction.create(db.collection(CAFES_COLLECTION).doc(cafeId).collection("managementAudit").doc(), {
    actorId, action, targetId, ...details, occurredAt: FieldValue.serverTimestamp(),
  });
}

// Every capacity-increasing write also updates this document. This serializes requests even when an eligible query is empty.
export function workspaceCapacity(db: Firestore, cafeId: string) {
  return db.collection(CAFES_COLLECTION).doc(cafeId).collection("management").doc("capacity");
}

export const capacityChange = () => ({ updatedAt: FieldValue.serverTimestamp() });

export function requireWorkspacePlan(plan: SubscriptionPlan | null) {
  if (!plan) throw new SalesRequestError("An active subscription or trial is required for this change.", 403);
  return plan;
}

export function requireCapacity(plan: SubscriptionPlan, limit: PlanLimit, usage: number, label: string) {
  const maximum = plan.limits[limit];
  if (maximum !== null && usage >= maximum) {
    throw new SalesRequestError(`Your ${plan.name} plan allows ${maximum} ${label}. Free capacity or choose a plan with a higher limit.`, 409);
  }
}

export async function writeBranch(db: Firestore, uid: string, body: unknown) {
  const input = body as { cafeId?: unknown; id?: unknown; action?: unknown; fields?: unknown } | null;
  const cafeId = salesId(input?.cafeId);
  const id = salesId(input?.id);
  const action = input?.action;
  if (action !== "create" && action !== "edit" && action !== "activate" && action !== "deactivate") {
    throw new SalesRequestError("Choose a valid branch action.");
  }
  const fields = action === "create" || action === "edit" ? contactFields(input?.fields) : null;
  const ref = db.collection(BRANCHES_COLLECTION).doc(id);
  const capacity = workspaceCapacity(db, cafeId);

  return runIdempotentTransaction(db, async (transaction) => {
    const actor = await authorizeWorkspaceChange(transaction, db, uid, cafeId, "branches:manage");
    const branch = (await transaction.get(ref)).data();
    if (action === "create" && branch) {
      if (branch.cafeId === cafeId && branch.createdByUserId === uid && fields
        && Object.entries(fields).every(([key, value]) => branch[key] === value)) return { id };
      throw new SalesRequestError("This branch identifier is already in use.", 409);
    }
    if (action !== "create" && branch?.cafeId !== cafeId) throw new SalesRequestError("Branch not found.", 404);
    if (action === "deactivate" && (branch?.isPrimary || id === cafeId)) {
      throw new SalesRequestError("The primary branch must remain active.", 409);
    }
    if ((action === "activate" && branch?.status === "active") || (action === "deactivate" && branch?.status === "inactive")
      || (action === "edit" && fields && Object.entries(fields).every(([key, value]) => (branch?.[key] ?? null) === value))) return { id };

    if (action === "create" || action === "activate") {
      const plan = requireWorkspacePlan(actor.plan);
      await transaction.get(capacity);
      const active = db.collection(BRANCHES_COLLECTION).where("cafeId", "==", cafeId).where("status", "==", "active");
      if (plan.limits.branches !== null) requireCapacity(plan, "branches", (await transaction.get(active.count())).data().count, "active branches");
    }
    if (action === "deactivate") {
      const scope = (collection: string) => db.collection(collection).where("cafeId", "==", cafeId).where("branchId", "==", id);
      const unresolved = await Promise.all([
        transaction.get(scope(ORDERS_COLLECTION).where("status", "in", ["open", "draft", "confirmed"]).limit(1)),
        transaction.get(scope(TABLES_COLLECTION).where("status", "==", "occupied").limit(1)),
        transaction.get(scope(TABLES_COLLECTION).where("activeOrderId", "!=", null).limit(1)),
      ]);
      if (unresolved.some((result) => !result.empty)) {
        throw new SalesRequestError("Finish or cancel unresolved orders and clear occupied tables before deactivating this branch.", 409);
      }
    }
    const updatedAt = FieldValue.serverTimestamp();
    if (action === "create") {
      transaction.create(ref, { cafeId, ...fields, status: "active", isPrimary: false, createdByUserId: uid, createdAt: updatedAt, updatedAt });
    } else {
      transaction.update(ref, fields ? { ...fields, updatedAt } : { status: action === "activate" ? "active" : "inactive", updatedAt });
    }
    if (action !== "edit") transaction.set(capacity, capacityChange());
    workspaceAudit(transaction, db, cafeId, uid, `branch.${action}`, id);
    return { id };
  });
}

export async function writeCafeSettings(db: Firestore, uid: string, body: unknown) {
  const input = body as { cafeId?: unknown; fields?: unknown } | null;
  const cafeId = salesId(input?.cafeId);
  const fields = {
    ...contactFields(input?.fields),
    email: optionalEmail(textField(input?.fields, "email")),
    businessType: optionalText(textField(input?.fields, "businessType"), "a business type", 60),
    panNumber: optionalText(textField(input?.fields, "panNumber"), "a PAN number", 32),
  };
  return runIdempotentTransaction(db, async (transaction) => {
    const actor = await authorizeWorkspaceChange(transaction, db, uid, cafeId, "cafe:settings");
    const changedFields = Object.keys(fields).filter((key) => (actor.cafe[key] ?? null) !== fields[key as keyof typeof fields]);
    if (changedFields.length) {
      transaction.update(db.collection(CAFES_COLLECTION).doc(cafeId), { ...fields, updatedAt: FieldValue.serverTimestamp() });
      workspaceAudit(transaction, db, cafeId, uid, "cafe.settings", cafeId, { changedFields });
    }
    return { id: cafeId };
  });
}
