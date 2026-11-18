import { hasPermission, type Permission } from "@/config/roles";
import type { UserRole } from "@/types";

interface RouteAccessRule {
  prefix: string;
  permission: Permission;
}

const routeAccessRules: RouteAccessRule[] = [
  { prefix: "/super-admin/subscriptions", permission: "platform:subscriptions:manage" },
  { prefix: "/super-admin/plans", permission: "platform:plans:manage" },
  { prefix: "/super-admin/cafes", permission: "platform:cafes:manage" },
  { prefix: "/super-admin/imports", permission: "platform:imports:manage" },
  { prefix: "/super-admin/users", permission: "platform:users:manage" },
  { prefix: "/super-admin/settings", permission: "platform:settings:manage" },
  { prefix: "/super-admin", permission: "platform:dashboard:view" },
  { prefix: "/customer/orders", permission: "customer:orders:view" },
  { prefix: "/customer/bills", permission: "customer:bills:view" },
  { prefix: "/customer/spending", permission: "customer:spending:view" },
  { prefix: "/customer/rewards", permission: "customer:rewards:view" },
  { prefix: "/customer/profile", permission: "customer:profile:view" },
  { prefix: "/customer", permission: "customer:dashboard:view" },
  { prefix: "/analytics/sales", permission: "analytics:sales:view" },
  { prefix: "/analytics/customers", permission: "analytics:customers:view" },
  { prefix: "/analytics/products", permission: "analytics:products:view" },
  { prefix: "/analytics/profit", permission: "analytics:profit:view" },
  { prefix: "/analytics/inventory", permission: "analytics:inventory:view" },
  { prefix: "/analytics/reviews", permission: "analytics:reviews:view" },
  { prefix: "/analytics/staff", permission: "analytics:staff:view" },
  { prefix: "/analytics/ambience", permission: "analytics:ambience:view" },
  { prefix: "/analytics/forecasting", permission: "analytics:forecasting:view" },
  { prefix: "/business-insights", permission: "business-insights:view" },
  { prefix: "/dashboard", permission: "dashboard:view" },
  { prefix: "/subscription", permission: "subscription:view" },
  { prefix: "/settings", permission: "cafe:settings" },
  { prefix: "/data-import", permission: "imports:manage" },
  { prefix: "/reports", permission: "reports:view" },
  { prefix: "/branches", permission: "branches:manage" },
  { prefix: "/profile", permission: "staff:profile:view" },
  { prefix: "/staff", permission: "staff:manage" },
  { prefix: "/expenses", permission: "expenses:view" },
  { prefix: "/inventory", permission: "inventory:view" },
  { prefix: "/tables", permission: "tables:view" },
  { prefix: "/takeaway", permission: "pos:use" },
  { prefix: "/pos", permission: "pos:use" },
  { prefix: "/orders", permission: "orders:view" },
  { prefix: "/bills", permission: "bills:view" },
  { prefix: "/customers", permission: "customers:view" },
  { prefix: "/menu", permission: "menu:view" },
];

function matchesPath(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function getRoutePermission(pathname: string) {
  return routeAccessRules.find((rule) => matchesPath(pathname, rule.prefix))?.permission ?? null;
}

export function canAccessRoute(role: UserRole | null, pathname: string) {
  const permission = getRoutePermission(pathname);

  if (!permission) {
    return false;
  }

  return hasPermission(role, permission);
}
