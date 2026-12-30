import {
  collection, doc, getDocFromServer, getDocsFromServer, limit, onSnapshot, query, where,
  type DocumentSnapshot, type DocumentData,
} from "firebase/firestore";
import {
  CAFE_CUSTOMER_RELATIONSHIPS_COLLECTION, CAFE_MEMBERSHIPS_COLLECTION,
  PLATFORM_USERS_COLLECTION, USERS_COLLECTION, WORKSPACE_READ_LIMIT, membershipId,
} from "@/constants/firestore";
import { isCafeRole, isPlatformRole } from "@/config/roles";
import { db } from "@/lib/firebase/config";
import type {
  CafeCustomerRelationship, CafeMembership, PlatformUser, UserProfile, UserRole,
} from "@/types";

export type AccessStatus =
  | "unauthenticated" | "active" | "missing_profile" | "no_role"
  | "pending_access" | "suspended" | "disabled" | "permission_error"
  | "network_error" | "error";

export interface ResolvedAccess {
  profile: UserProfile | null;
  platformUser: PlatformUser | null;
  memberships: CafeMembership[];
  customerRelationships: CafeCustomerRelationship[];
  activeMembership: CafeMembership | null;
  activeCustomerRelationship: CafeCustomerRelationship | null;
  role: UserRole | null;
  status: AccessStatus;
}

export const emptyAccess: ResolvedAccess = {
  profile: null, platformUser: null, memberships: [], customerRelationships: [],
  activeMembership: null, activeCustomerRelationship: null, role: null,
  status: "unauthenticated",
};

export function readDocument<T extends { id: string }>(snapshot: DocumentSnapshot<DocumentData>) {
  return snapshot.exists() ? ({ ...snapshot.data(), id: snapshot.id } as T) : null;
}

async function ownRecords<T extends { id: string }>(name: string, uid: string) {
  const records = await getDocsFromServer(query(
    collection(db, name), where("userId", "==", uid), limit(WORKSPACE_READ_LIMIT),
  ));
  return records.docs.map((record) => ({ ...record.data(), id: record.id }) as T);
}

function membershipQuery(uid: string) {
  return query(collection(db, CAFE_MEMBERSHIPS_COLLECTION), where("userId", "==", uid));
}

function canonicalMemberships(uid: string, records: readonly DocumentSnapshot<DocumentData>[]) {
  return records.flatMap((record) => {
    const member = readDocument<CafeMembership>(record);
    return member && member.userId === uid && member.id === membershipId(member.cafeId, uid) ? [member] : [];
  });
}

export function observeUserMemberships(uid: string, receive: (memberships: CafeMembership[]) => void) {
  return onSnapshot(membershipQuery(uid), { includeMetadataChanges: true }, (result) => {
    if (!result.metadata.fromCache) receive(canonicalMemberships(uid, result.docs));
  }, () => {
    // Workspace reads and server mutations independently enforce current membership.
  });
}

export async function resolveUserAccess(uid: string, preferredCafeId?: string): Promise<ResolvedAccess> {
  const [profileDoc, platformDoc] = await Promise.all([
    getDocFromServer(doc(db, USERS_COLLECTION, uid)),
    getDocFromServer(doc(db, PLATFORM_USERS_COLLECTION, uid)),
  ]);
  if (!profileDoc.exists()) return { ...emptyAccess, status: "missing_profile" };

  const profile = { ...profileDoc.data(), uid } as UserProfile;
  const platformUser = platformDoc.exists() ? { ...platformDoc.data(), uid } as PlatformUser : null;
  const access = { ...emptyAccess, profile, platformUser };
  if (profile.status !== "active" || platformUser?.status === "disabled") {
    return { ...access, status: "disabled" };
  }
  if (platformUser?.status === "active" && isPlatformRole(platformUser.role)) {
    return { ...access, status: "active", role: platformUser.role };
  }

  const memberships = canonicalMemberships(uid, (await getDocsFromServer(membershipQuery(uid))).docs);
  const activeMemberships = memberships.filter(({ role, status }) => status === "active" && isCafeRole(role));
  const activeMembership = activeMemberships.find((entry) => entry.cafeId === preferredCafeId)
    ?? activeMemberships[0];
  if (activeMembership) {
    return { ...access, memberships, activeMembership, role: activeMembership.role, status: "active" };
  }

  const customerRelationships = await ownRecords<CafeCustomerRelationship>(CAFE_CUSTOMER_RELATIONSHIPS_COLLECTION, uid);
  const activeCustomerRelationship = customerRelationships.find(({ status }) => status === "active");
  if (activeCustomerRelationship) {
    return {
      ...access, memberships, customerRelationships, activeCustomerRelationship,
      role: "customer", status: "active",
    };
  }

  const status = memberships.some((entry) => entry.status === "suspended") ||
    customerRelationships.some((entry) => entry.status === "blocked")
    ? "suspended"
    : memberships.length || customerRelationships.length ? "pending_access" : "no_role";
  return { ...access, memberships, customerRelationships, status };
}

export function getAccessErrorStatus(error: unknown): AccessStatus {
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : "";
  if (code === "permission-denied" || code === "unauthenticated") return "permission_error";
  if (code === "unavailable" || code === "deadline-exceeded" || code === "auth/network-request-failed") {
    return "network_error";
  }
  return "error";
}
