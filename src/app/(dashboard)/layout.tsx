import { DashboardShell } from "@/components/layout/DashboardShell";

export default function CafeDashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <DashboardShell role="cafe_owner">{children}</DashboardShell>;
}
