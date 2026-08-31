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
import type { UserRole } from "@/types";

export interface NavigationItem {
  title: string;
  href: string;
  icon: LucideIcon;
}

export interface NavigationSection {
  title: string;
  items: NavigationItem[];
}

const cafeAnalyticsItems: NavigationItem[] = [
  { title: "Business Insights", href: "/business-insights", icon: Sparkles },
  { title: "Sales Analytics", href: "/analytics/sales", icon: TrendingUp },
  { title: "Customer Analytics", href: "/analytics/customers", icon: Users },
  { title: "Product Analytics", href: "/analytics/products", icon: Coffee },
  { title: "Profit Analytics", href: "/analytics/profit", icon: BadgeDollarSign },
  { title: "Inventory Analytics", href: "/analytics/inventory", icon: Package },
  { title: "Staff Analytics", href: "/analytics/staff", icon: ClipboardList },
  { title: "Review Analytics", href: "/analytics/reviews", icon: Star },
  { title: "Ambience Analytics", href: "/analytics/ambience", icon: Store },
  { title: "Forecasting", href: "/analytics/forecasting", icon: LineChart },
];

const cafeOperationsItems: NavigationItem[] = [
  { title: "POS", href: "/pos", icon: CreditCard },
  { title: "Orders", href: "/orders", icon: ShoppingBag },
  { title: "Bills", href: "/bills", icon: ReceiptText },
  { title: "Customers", href: "/customers", icon: Users },
  { title: "Menu", href: "/menu", icon: Coffee },
  { title: "Inventory", href: "/inventory", icon: Package },
  { title: "Expenses", href: "/expenses", icon: WalletCards },
  { title: "Staff", href: "/staff", icon: ClipboardList },
  { title: "Branches", href: "/branches", icon: Building2 },
  { title: "Data Import", href: "/data-import", icon: FileInput },
  { title: "Reports", href: "/reports", icon: FileBarChart },
  { title: "Subscription", href: "/subscription", icon: CreditCard },
  { title: "Cafe Settings", href: "/settings", icon: Settings },
];

export const navigationByRole: Record<UserRole, NavigationSection[]> = {
  super_admin: [
    {
      title: "Platform",
      items: [
        { title: "Overview", href: "/super-admin", icon: Gauge },
        { title: "Cafes", href: "/super-admin/cafes", icon: Store },
        { title: "Subscriptions", href: "/super-admin/subscriptions", icon: ReceiptText },
        { title: "Plans", href: "/super-admin/plans", icon: CreditCard },
        { title: "Data Imports", href: "/super-admin/imports", icon: FileInput },
        { title: "Users", href: "/super-admin/users", icon: Users },
        { title: "System Settings", href: "/super-admin/settings", icon: Settings },
      ],
    },
  ],
  cafe_owner: [
    {
      title: "Workspace",
      items: [{ title: "Overview", href: "/dashboard", icon: Home }],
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
      items: [{ title: "Overview", href: "/dashboard", icon: Home }],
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
        { title: "POS", href: "/pos", icon: CreditCard },
        { title: "Orders", href: "/orders", icon: ShoppingBag },
        { title: "Bills", href: "/bills", icon: ReceiptText },
        { title: "Customers", href: "/customers", icon: Users },
        { title: "Menu", href: "/menu", icon: Coffee },
      ],
    },
  ],
  customer: [
    {
      title: "Customer",
      items: [
        { title: "Dashboard", href: "/customer", icon: Gauge },
        { title: "Orders", href: "/customer/orders", icon: ShoppingBag },
        { title: "Bills", href: "/customer/bills", icon: ReceiptText },
        { title: "Spending", href: "/customer/spending", icon: BarChart3 },
        { title: "Rewards", href: "/customer/rewards", icon: Star },
        { title: "Profile", href: "/customer/profile", icon: Users },
      ],
    },
  ],
};

export function getNavigationForRole(role: UserRole) {
  return navigationByRole[role];
}
