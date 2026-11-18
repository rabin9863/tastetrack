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
    href: "/demo/super-admin",
  },
  {
    title: "Cafe Owner",
    role: "cafe_owner",
    description: "Preview the cafe leadership analytics workspace.",
    href: "/demo/cafe-owner",
  },
  {
    title: "Cafe Admin",
    role: "cafe_admin",
    description: "Preview manager-focused analytics and operations.",
    href: "/demo/cafe-admin",
  },
  {
    title: "Cafe Staff",
    role: "cafe_staff",
    description: "Preview front-of-house operational routes.",
    href: "/demo/cafe-staff",
  },
  {
    title: "Customer",
    role: "customer",
    description: "Preview the customer account workspace.",
    href: "/demo/customer",
  },
];
