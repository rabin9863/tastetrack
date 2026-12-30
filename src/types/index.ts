import type { Timestamp } from "firebase/firestore";
import type { PlanId } from "@/config/plans";

export type UserRole =
  | "super_admin"
  | "cafe_owner"
  | "cafe_admin"
  | "cafe_staff"
  | "customer";

export type SubscriptionStatus = "trial" | "active" | "past_due" | "suspended" | "cancelled";

export type CafeStatus = "pending" | "active" | "suspended" | "rejected";

export type UserStatus = "active" | "disabled";

export type MembershipStatus = "active" | "invited" | "suspended";

export type CustomerRelationshipStatus = "active" | "inactive" | "blocked";

export type FirestoreDate = Timestamp | Date | string | null;

export type PlatformRole = Extract<UserRole, "super_admin">;

export type CafeRole = Extract<UserRole, "cafe_owner" | "cafe_admin" | "cafe_staff">;

export interface UserProfile {
  uid: string;
  displayName: string;
  phoneNumber?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  status: UserStatus;
  createdAt?: FirestoreDate;
  updatedAt?: FirestoreDate;
}

export interface Cafe {
  id: string;
  name: string;
  slug?: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  province?: string | null;
  district?: string | null;
  municipality?: string | null;
  panNumber?: string | null;
  logoUrl?: string | null;
  coverImageUrl?: string | null;
  businessType?: string | null;
  ownerUserId: string;
  status: CafeStatus;
  createdAt: FirestoreDate;
  updatedAt: FirestoreDate;
}

export interface CafeMembership {
  id: string;
  userId: string;
  cafeId: string;
  role: CafeRole;
  status: MembershipStatus;
  branchIds: string[];
  staffProfileId?: string;
  defaultBranchId?: string | null;
  createdAt?: FirestoreDate;
  updatedAt?: FirestoreDate;
}

export interface PlatformUser {
  uid: string;
  role: PlatformRole;
  status: UserStatus;
  createdAt?: FirestoreDate;
  updatedAt?: FirestoreDate;
}

export interface CafeCustomerRelationship {
  id: string;
  userId: string;
  cafeId: string;
  customerId: string;
  status: CustomerRelationshipStatus;
  createdAt?: FirestoreDate;
  updatedAt?: FirestoreDate;
}

export interface Subscription {
  id: string;
  cafeId: string;
  planId: PlanId;
  status: SubscriptionStatus;
  startDate: FirestoreDate;
  renewalDate?: FirestoreDate;
  trialEndsAt?: FirestoreDate;
  priceNpr: number | null;
  createdAt: FirestoreDate;
  updatedAt: FirestoreDate;
}

export interface Branch {
  id: string;
  cafeId: string;
  name: string;
  phone?: string | null;
  address?: string | null;
  province?: string | null;
  district?: string | null;
  municipality?: string | null;
  status: "active" | "inactive";
  isPrimary: boolean;
  createdAt: FirestoreDate;
  updatedAt: FirestoreDate;
}
