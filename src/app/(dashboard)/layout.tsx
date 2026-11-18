import { ProtectedDashboardLayout } from "@/components/layout/ProtectedDashboardLayout";

export default function CafeDashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <ProtectedDashboardLayout>{children}</ProtectedDashboardLayout>;
}
