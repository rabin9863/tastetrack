import {
  BadgeDollarSign,
  BarChart3,
  Building2,
  ClipboardList,
  Coffee,
  CreditCard,
  FileBarChart,
  FileInput,
  Gauge,
  Home,
  LineChart,
  Package,
  ReceiptText,
  Settings,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  TrendingUp,
  Users,
  WalletCards,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { hasPermission, type Permission } from "@/config/roles";
import type { UserRole } from "@/types";

export interface NavigationItem {
  title: string;
  href: string;
  icon: LucideIcon;
  permission: Permission;
}

export interface NavigationSection {
  title: string;
  items: NavigationItem[];
}

const cafeAnalyticsItems: NavigationItem[] = [
  { title: "Business Insights", href: "/business-insights", icon: Sparkles, permission: "business-insights:view" },
  { title: "Sales Analytics", href: "/analytics/sales", icon: TrendingUp, permission: "analytics:sales:view" },
  { title: "Customer Analytics", href: "/analytics/customers", icon: Users, permission: "analytics:customers:view" },
  { title: "Product Analytics", href: "/analytics/products", icon: Coffee, permission: "analytics:products:view" },
  { title: "Profit Analytics", href: "/analytics/profit", icon: BadgeDollarSign, permission: "analytics:profit:view" },
  { title: "Inventory Analytics", href: "/analytics/inventory", icon: Package, permission: "analytics:inventory:view" },
  { title: "Staff Analytics", href: "/analytics/staff", icon: ClipboardList, permission: "analytics:staff:view" },
  { title: "Review Analytics", href: "/analytics/reviews", icon: Star, permission: "analytics:reviews:view" },
  { title: "Ambience Analytics", href: "/analytics/ambience", icon: Store, permission: "analytics:ambience:view" },
  { title: "Forecasting", href: "/analytics/forecasting", icon: LineChart, permission: "analytics:forecasting:view" },
];

const cafeOperationsItems: NavigationItem[] = [
  { title: "POS", href: "/pos", icon: CreditCard, permission: "pos:use" },
  { title: "Orders", href: "/orders", icon: ShoppingBag, permission: "orders:view" },
  { title: "Bills", href: "/bills", icon: ReceiptText, permission: "bills:view" },
  { title: "Customers", href: "/customers", icon: Users, permission: "customers:view" },
  { title: "Menu", href: "/menu", icon: Coffee, permission: "menu:view" },
  { title: "Inventory", href: "/inventory", icon: Package, permission: "inventory:view" },
  { title: "Expenses", href: "/expenses", icon: WalletCards, permission: "expenses:view" },
  { title: "Staff", href: "/staff", icon: ClipboardList, permission: "staff:manage" },
  { title: "Branches", href: "/branches", icon: Building2, permission: "branches:manage" },
  { title: "Data Import", href: "/data-import", icon: FileInput, permission: "imports:manage" },
  { title: "Reports", href: "/reports", icon: FileBarChart, permission: "reports:view" },
  { title: "Subscription", href: "/subscription", icon: CreditCard, permission: "subscription:view" },
  { title: "Cafe Settings", href: "/settings", icon: Settings, permission: "cafe:settings" },
];

export const navigationByRole: Record<UserRole, NavigationSection[]> = {
  super_admin: [
    {
      title: "Platform",
      items: [
        { title: "Overview", href: "/super-admin", icon: Gauge, permission: "platform:dashboard:view" },
        { title: "Cafes", href: "/super-admin/cafes", icon: Store, permission: "platform:cafes:manage" },
        { title: "Subscriptions", href: "/super-admin/subscriptions", icon: ReceiptText, permission: "platform:subscriptions:manage" },
        { title: "Plans", href: "/super-admin/plans", icon: CreditCard, permission: "platform:plans:manage" },
        { title: "Data Imports", href: "/super-admin/imports", icon: FileInput, permission: "platform:imports:manage" },
        { title: "Users", href: "/super-admin/users", icon: Users, permission: "platform:users:manage" },
        { title: "System Settings", href: "/super-admin/settings", icon: Settings, permission: "platform:settings:manage" },
      ],
    },
  ],
  cafe_owner: [
    {
      title: "Workspace",
      items: [{ title: "Overview", href: "/dashboard", icon: Home, permission: "dashboard:view" }],
    },
    {
      title: "Analytics",
      items: cafeAnalyticsItems,
    },
    {
      title: "Operations",
      items: cafeOperationsItems,
    },
  ],
  cafe_admin: [
    {
      title: "Workspace",
      items: [{ title: "Overview", href: "/dashboard", icon: Home, permission: "dashboard:view" }],
    },
    {
      title: "Analytics",
      items: cafeAnalyticsItems.filter((item) => item.href !== "/analytics/profit"),
    },
    {
      title: "Operations",
      items: cafeOperationsItems.filter((item) => item.href !== "/subscription"),
    },
  ],
  cafe_staff: [
    {
      title: "Front of House",
      items: [
        { title: "POS", href: "/pos", icon: CreditCard, permission: "pos:use" },
        { title: "Orders", href: "/orders", icon: ShoppingBag, permission: "orders:view" },
        { title: "Bills", href: "/bills", icon: ReceiptText, permission: "bills:view" },
        { title: "Customers", href: "/customers", icon: Users, permission: "customers:view" },
        { title: "Menu", href: "/menu", icon: Coffee, permission: "menu:view" },
      ],
    },
  ],
  customer: [
    {
      title: "Customer",
      items: [
        { title: "Dashboard", href: "/customer", icon: Gauge, permission: "customer:dashboard:view" },
        { title: "Orders", href: "/customer/orders", icon: ShoppingBag, permission: "customer:orders:view" },
        { title: "Bills", href: "/customer/bills", icon: ReceiptText, permission: "customer:bills:view" },
        { title: "Spending", href: "/customer/spending", icon: BarChart3, permission: "customer:spending:view" },
        { title: "Rewards", href: "/customer/rewards", icon: Star, permission: "customer:rewards:view" },
        { title: "Profile", href: "/customer/profile", icon: Users, permission: "customer:profile:view" },
      ],
    },
  ],
};

export function getNavigationForRole(role: UserRole) {
  return navigationByRole[role]
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => hasPermission(role, item.permission)),
    }))
    .filter((section) => section.items.length > 0);
}
