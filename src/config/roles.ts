import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/constants/roles";
import type { UserRole } from "@/types";

export type Permission =
  | "dashboard:view"
  | "business-insights:view"
  | "analytics:sales:view"
  | "analytics:customers:view"
  | "analytics:products:view"
  | "analytics:profit:view"
  | "analytics:inventory:view"
  | "analytics:reviews:view"
  | "analytics:staff:view"
  | "analytics:ambience:view"
  | "analytics:forecasting:view"
  | "pos:use"
  | "tables:view"
  | "tables:manage"
  | "orders:view"
  | "orders:create"
  | "orders:cancel"
  | "bills:view"
  | "customers:view"
  | "customers:create"
  | "customers:manage"
  | "menu:view"
  | "menu:manage"
  | "inventory:view"
  | "expenses:view"
  | "staff:manage"
  | "branches:manage"
  | "imports:manage"
  | "reports:view"
  | "subscription:view"
  | "subscription:manage"
  | "cafe:settings"
  | "customer:dashboard:view"
  | "customer:orders:view"
  | "customer:bills:view"
  | "customer:spending:view"
  | "customer:rewards:view"
  | "staff:profile:view"
  | "customer:profile:view"
  | "platform:dashboard:view"
  | "platform:cafes:manage"
  | "platform:subscriptions:manage"
  | "platform:plans:manage"
  | "platform:users:manage"
  | "platform:imports:manage"
  | "platform:settings:manage";

export interface RoleConfig {
  role: UserRole;
  label: string;
  description: string;
  homePath: string;
  dashboardScope: "platform" | "cafe" | "customer";
  permissions: readonly Permission[];
}

export const roleConfigs: Record<UserRole, RoleConfig> = {
  super_admin: {
    role: "super_admin",
    label: ROLE_LABELS.super_admin,
    description: ROLE_DESCRIPTIONS.super_admin,
    homePath: "/super-admin",
    dashboardScope: "platform",
    permissions: [
      "platform:dashboard:view",
      "platform:cafes:manage",
      "platform:subscriptions:manage",
      "platform:plans:manage",
      "platform:users:manage",
      "platform:imports:manage",
      "platform:settings:manage",
    ],
  },
  cafe_owner: {
    role: "cafe_owner",
    label: ROLE_LABELS.cafe_owner,
    description: ROLE_DESCRIPTIONS.cafe_owner,
    homePath: "/dashboard",
    dashboardScope: "cafe",
    permissions: [
      "dashboard:view",
      "business-insights:view",
      "analytics:sales:view",
      "analytics:customers:view",
      "analytics:products:view",
      "analytics:profit:view",
      "analytics:inventory:view",
      "analytics:reviews:view",
      "analytics:staff:view",
      "analytics:ambience:view",
      "analytics:forecasting:view",
      "pos:use",
      "tables:view",
      "orders:view",
      "orders:create",
      "orders:cancel",
      "tables:manage",
      "bills:view",
      "customers:view",
      "customers:create",
      "customers:manage",
      "menu:view",
      "menu:manage",
      "inventory:view",
      "expenses:view",
      "staff:manage",
      "branches:manage",
      "imports:manage",
      "reports:view",
      "subscription:view",
      "subscription:manage",
      "cafe:settings",
    ],
  },
  cafe_admin: {
    role: "cafe_admin",
    label: ROLE_LABELS.cafe_admin,
    description: ROLE_DESCRIPTIONS.cafe_admin,
    homePath: "/dashboard",
    dashboardScope: "cafe",
    permissions: [
      "dashboard:view",
      "business-insights:view",
      "analytics:sales:view",
      "analytics:customers:view",
      "analytics:products:view",
      "analytics:inventory:view",
      "analytics:reviews:view",
      "analytics:staff:view",
      "analytics:ambience:view",
      "analytics:forecasting:view",
      "pos:use",
      "tables:view",
      "orders:view",
      "orders:create",
      "orders:cancel",
      "tables:manage",
      "bills:view",
      "customers:view",
      "customers:create",
      "customers:manage",
      "menu:view",
      "menu:manage",
      "inventory:view",
      "expenses:view",
      "staff:manage",
      "branches:manage",
      "imports:manage",
      "reports:view",
      "subscription:view",
      "cafe:settings",
    ],
  },
  cafe_staff: {
    role: "cafe_staff",
    label: ROLE_LABELS.cafe_staff,
    description: ROLE_DESCRIPTIONS.cafe_staff,
    homePath: "/pos",
    dashboardScope: "cafe",
    permissions: [
      "pos:use",
      "tables:view",
      "orders:view",
      "orders:create",
      "bills:view",
      "customers:view",
      "customers:create",
      "menu:view",
      "staff:profile:view",
    ],
  },
  customer: {
    role: "customer",
    label: ROLE_LABELS.customer,
    description: ROLE_DESCRIPTIONS.customer,
    homePath: "/customer",
    dashboardScope: "customer",
    permissions: [
      "customer:dashboard:view",
      "customer:orders:view",
      "customer:bills:view",
      "customer:spending:view",
      "customer:rewards:view",
      "customer:profile:view",
    ],
  },
};

export function getRoleConfig(role: UserRole) {
  return roleConfigs[role];
}

export function isPlatformRole(role: string | null | undefined): role is "super_admin" {
  return role === "super_admin";
}

export function isCafeRole(
  role: string | null | undefined,
): role is "cafe_owner" | "cafe_admin" | "cafe_staff" {
  return role === "cafe_owner" || role === "cafe_admin" || role === "cafe_staff";
}

export function isCustomerRole(role: string | null | undefined): role is "customer" {
  return role === "customer";
}

export function hasPermission(role: UserRole | null, permission: Permission) {
  if (!role) {
    return false;
  }

  return roleConfigs[role].permissions.includes(permission);
}

export function isBranchRestricted(membership?: { role: string; staffProfileId?: string } | null) {
  return membership?.role === "cafe_staff" || (membership?.role === "cafe_admin" && typeof membership.staffProfileId === "string");
}
