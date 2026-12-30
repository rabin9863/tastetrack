import { BRANCHES_COLLECTION, PLATFORM_USERS_COLLECTION, USERS_COLLECTION } from "@/constants/firestore";
import { authorizeWorkspaceChange, salesId } from "@/services/server/salesAccess";
import { handleSalesRequest } from "@/services/server/salesHttp";
import { staffDirectory, staffSeatUsage } from "@/services/server/staffRecords";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleSalesRequest(request, (db, uid, body) => {
    const cafeId = salesId((body as { cafeId?: unknown } | null)?.cafeId);
    return db.runTransaction(async (transaction) => {
      const [platform, user] = await transaction.getAll(db.collection(PLATFORM_USERS_COLLECTION).doc(uid), db.collection(USERS_COLLECTION).doc(uid));
      if (platform.get("role") !== "super_admin" || platform.get("status") !== "active" || user.get("status") !== "active") {
        await authorizeWorkspaceChange(transaction, db, uid, cafeId, "subscription:view", false);
      }
      const [branches, staff, activeEmployees] = await Promise.all([
        transaction.get(db.collection(BRANCHES_COLLECTION).where("cafeId", "==", cafeId).where("status", "==", "active").count()),
        staffSeatUsage(transaction, db, cafeId),
        transaction.get(staffDirectory(db, cafeId).where("employmentStatus", "==", "active").count()),
      ]);
      return { branches: branches.data().count, staff, activeEmployees: activeEmployees.data().count };
    });
  });
}
