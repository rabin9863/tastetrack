import type { UserRole } from "@/types";

export const USER_ROLES = [
  "super_admin",
  "cafe_owner",
  "cafe_admin",
  "cafe_staff",
  "customer",
] as const satisfies readonly UserRole[];

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Admin",
  cafe_owner: "Cafe Owner",
  cafe_admin: "Cafe Admin",
  cafe_staff: "Cafe Staff",
  customer: "Customer",
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  super_admin: "Platform operator with access to cafes, plans, users, and imports.",
  cafe_owner: "Business owner with full access to cafe analytics and operations.",
  cafe_admin: "Manager with day-to-day access to analytics and operational modules.",
  cafe_staff: "Team member focused on POS, orders, bills, and customer service.",
  customer: "Cafe customer with personal orders, bills, spending, and rewards.",
};

export function isUserRole(value: string | null | undefined): value is UserRole {
  return USER_ROLES.includes(value as UserRole);
}
