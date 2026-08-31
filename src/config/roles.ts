import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/constants/roles";
import type { UserRole } from "@/types";

export interface RoleConfig {
  role: UserRole;
  label: string;
  description: string;
  homePath: string;
  dashboardScope: "platform" | "cafe" | "customer";
}

export const roleConfigs: Record<UserRole, RoleConfig> = {
  super_admin: {
    role: "super_admin",
    label: ROLE_LABELS.super_admin,
    description: ROLE_DESCRIPTIONS.super_admin,
    homePath: "/super-admin",
    dashboardScope: "platform",
  },
  cafe_owner: {
    role: "cafe_owner",
    label: ROLE_LABELS.cafe_owner,
    description: ROLE_DESCRIPTIONS.cafe_owner,
    homePath: "/dashboard",
    dashboardScope: "cafe",
  },
  cafe_admin: {
    role: "cafe_admin",
    label: ROLE_LABELS.cafe_admin,
    description: ROLE_DESCRIPTIONS.cafe_admin,
    homePath: "/dashboard",
    dashboardScope: "cafe",
  },
  cafe_staff: {
    role: "cafe_staff",
    label: ROLE_LABELS.cafe_staff,
    description: ROLE_DESCRIPTIONS.cafe_staff,
    homePath: "/pos",
    dashboardScope: "cafe",
  },
  customer: {
    role: "customer",
    label: ROLE_LABELS.customer,
    description: ROLE_DESCRIPTIONS.customer,
    homePath: "/customer",
    dashboardScope: "customer",
  },
};

export function getRoleConfig(role: UserRole) {
  return roleConfigs[role];
}
