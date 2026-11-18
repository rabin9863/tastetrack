import { ProtectedDashboardLayout } from "@/components/layout/ProtectedDashboardLayout";

export default function SuperAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <ProtectedDashboardLayout>{children}</ProtectedDashboardLayout>;
}
