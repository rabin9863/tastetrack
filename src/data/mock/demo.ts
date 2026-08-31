import type { UserRole } from "@/types";

export interface DemoRoleCard {
  title: string;
  role: UserRole;
  description: string;
  href: string;
}

export const demoRoleCards: DemoRoleCard[] = [
  {
    title: "Super Admin",
    role: "super_admin",
    description: "Preview the platform operator workspace.",
    href: "/super-admin",
  },
  {
    title: "Cafe Owner",
    role: "cafe_owner",
    description: "Preview the cafe leadership analytics workspace.",
    href: "/dashboard",
  },
  {
    title: "Cafe Admin",
    role: "cafe_admin",
    description: "Preview manager-focused analytics and operations.",
    href: "/dashboard",
  },
  {
    title: "Cafe Staff",
    role: "cafe_staff",
    description: "Preview front-of-house operational routes.",
    href: "/pos",
  },
  {
    title: "Customer",
    role: "customer",
    description: "Preview the customer account workspace.",
    href: "/customer",
  },
];
