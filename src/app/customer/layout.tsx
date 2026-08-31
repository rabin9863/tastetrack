import { DashboardShell } from "@/components/layout/DashboardShell";

export default function CustomerLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <DashboardShell role="customer">{children}</DashboardShell>;
}
