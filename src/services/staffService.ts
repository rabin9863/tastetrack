import { collection, getDocsFromServer, limit, orderBy, query, where } from "firebase/firestore";
import { CAFE_MEMBERSHIPS_COLLECTION, membershipId, STAFF_PROFILES_COLLECTION } from "@/constants/firestore";
import { db } from "@/lib/firebase/config";
import { coreRecord, createCoreRecord, getCoreRecord, listCoreRecords, updateCoreRecord, type CoreCursor } from "@/services/coreFirestore";
import type { CafeMembership } from "@/types";
import type { RecordStatus, StaffProfile } from "@/types/coreDomain";
import { CoreValidationError, maxStaffBranches, option, optionalEmail, optionalImage, optionalPhone, optionalText, recordStatuses, requiredText } from "@/utils/coreValidation";
import { nepalStartOfDay } from "@/utils/nepalDate";

export type StaffInput = Pick<StaffProfile,
  "displayName" | "phoneNumber" | "email" | "jobTitle" | "employmentStatus" | "defaultBranchId" | "branchIds" | "userId" | "avatarUrl"
> & { joinedDate?: string };

function validateStaff(input: StaffInput) {
  const primary = optionalText(input.defaultBranchId, "a primary branch", 128);
  const branchIds = [...new Set([...(primary ? [primary] : []), ...input.branchIds])];
  if (branchIds.length > maxStaffBranches) throw new CoreValidationError(`Assign up to ${maxStaffBranches} branches.`);
  return {
    displayName: requiredText(input.displayName, "a staff name", 100), phoneNumber: optionalPhone(input.phoneNumber),
    email: optionalEmail(input.email), jobTitle: optionalText(input.jobTitle, "a job title", 100),
    employmentStatus: option(input.employmentStatus, recordStatuses, "employment status"),
    defaultBranchId: primary, branchIds,
    userId: optionalText(input.userId, "a member UID", 128), avatarUrl: optionalImage(input.avatarUrl),
    joinedAt: input.joinedDate ? nepalStartOfDay(input.joinedDate) : null,
  };
}

export function createStaffProfile(cafeId: string, input: StaffInput) {
  return createCoreRecord(STAFF_PROFILES_COLLECTION, cafeId, validateStaff(input));
}

export function updateStaffProfile(cafeId: string, id: string, input: StaffInput) {
  return updateCoreRecord(STAFF_PROFILES_COLLECTION, cafeId, id, validateStaff(input));
}

export function setStaffStatus(cafeId: string, id: string, status: RecordStatus) {
  return updateCoreRecord(STAFF_PROFILES_COLLECTION, cafeId, id, {
    employmentStatus: option(status, recordStatuses, "employment status"),
  });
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
