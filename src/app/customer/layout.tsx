import { ProtectedDashboardLayout } from "@/components/layout/ProtectedDashboardLayout";

export default function CustomerLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <ProtectedDashboardLayout>{children}</ProtectedDashboardLayout>;
}
