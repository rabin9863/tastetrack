import { collection, getDocsFromServer, limit, orderBy, query, where } from "firebase/firestore";
import { CAFE_MEMBERSHIPS_COLLECTION, membershipId, STAFF_PROFILES_COLLECTION } from "@/constants/firestore";
import { db } from "@/lib/firebase/config";
import { coreRecord, getCoreRecord, listCoreRecords, type CoreCursor } from "@/services/coreFirestore";
import { submitCoreMutation } from "@/services/coreMutations";
import type { CafeMembership } from "@/types";
import type { RecordStatus, StaffProfile } from "@/types/coreDomain";

export type StaffInput = Pick<StaffProfile,
  "displayName" | "phoneNumber" | "email" | "jobTitle" | "employmentStatus" | "defaultBranchId" | "branchIds" | "avatarUrl"
> & { joinedDate?: string };

export type StaffAccessAction = "activate" | "resend" | "manage" | "revoke" | "reset";

export function saveStaff(uid: string, cafeId: string, id: string, fields: StaffInput, create: boolean) {
  return submitCoreMutation<{ id: string }>(uid, "/api/staff", { cafeId, id, action: create ? "create" : "edit", fields });
}

export function setStaffStatus(uid: string, cafeId: string, id: string, status: RecordStatus) {
  return submitCoreMutation<{ id: string }>(uid, "/api/staff", { cafeId, id, action: "employment", status });
}

export function manageStaffAccess(uid: string, cafeId: string, id: string, action: StaffAccessAction, role?: string) {
  return submitCoreMutation<{ id: string; email?: "requested" | "emulator" | "unconfirmed" | "recent" }>(
    uid, "/api/staff", { cafeId, id, action, role, operation: "access" },
  );
}

export function getStaffProfile(cafeId: string, id: string) {
  return getCoreRecord<StaffProfile>(STAFF_PROFILES_COLLECTION, cafeId, id);
}

export function listStaffProfiles(cafeId: string, branchId?: string, cursor: CoreCursor | null = null) {
  return listCoreRecords<StaffProfile>(STAFF_PROFILES_COLLECTION, cafeId, cursor, [
    ...(branchId ? [where("branchIds", "array-contains", branchId)] : []), orderBy("createdAt", "desc"),
  ]);
}

export async function readStaffMemberships(cafeId: string, linkedUsers: readonly string[]) {
  const uids = [...new Set(linkedUsers)];
  if (!uids.length) return [];
  const members = await getDocsFromServer(query(
    collection(db, CAFE_MEMBERSHIPS_COLLECTION), where("cafeId", "==", cafeId),
    where("userId", "in", uids), limit(uids.length),
  ));
  return members.docs.map(coreRecord<CafeMembership>).filter(({ id, userId }) => id === membershipId(cafeId, userId));
}
