export type UserRole =
  | "super_admin"
  | "cafe_owner"
  | "cafe_admin"
  | "cafe_staff"
  | "customer";

export type SubscriptionStatus = "trial" | "active" | "past_due" | "cancelled";

export type CafeStatus = "pending" | "active" | "suspended";

export interface UserProfile {
  id: string;
  displayName: string;
  email: string;
  phoneNumber?: string;
  role: UserRole;
  cafeIds?: string[];
  activeCafeId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Cafe {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  status: CafeStatus;
  activeSubscriptionId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CafeMembership {
  id: string;
  cafeId: string;
  userId: string;
  role: Extract<UserRole, "cafe_owner" | "cafe_admin" | "cafe_staff">;
  branchIds?: string[];
  isActive: boolean;
  createdAt?: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  priceMonthly: number;
  currency: string;
  maxBranches: number;
  maxStaff: number;
  features: string[];
  isActive: boolean;
}

export interface Subscription {
  id: string;
  cafeId: string;
  planId: string;
  status: SubscriptionStatus;
  startedAt: string;
  renewsAt?: string;
  cancelledAt?: string;
}

export interface Branch {
  id: string;
  cafeId: string;
  name: string;
  location?: string;
  isPrimary: boolean;
  isActive: boolean;
  createdAt?: string;
}
