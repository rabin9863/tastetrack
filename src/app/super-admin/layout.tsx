import { DashboardShell } from "@/components/layout/DashboardShell";

export default function SuperAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <DashboardShell role="super_admin">{children}</DashboardShell>;
}
