import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonStyles } from "@/components/ui/Button";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { getNavigationForRole } from "@/config/navigation";
import { getRoleConfig } from "@/config/roles";
import type { UserRole } from "@/types";

interface DemoRoleWorkspaceProps {
  role: UserRole;
}

export function DemoRoleWorkspace({ role }: DemoRoleWorkspaceProps) {
  const roleConfig = getRoleConfig(role);
  const sections = getNavigationForRole(role);
  const visibleItems = sections.flatMap((section) => section.items).slice(0, 6);

  return (
    <DashboardShell role={role} demo>
      <div className="space-y-6">
        <PageHeader
          description={roleConfig.description}
          eyebrow="Demo Mode"
          title={`${roleConfig.label} Preview`}
          actions={<Link href="/demo" className={buttonStyles({ variant: "outline" })}>All demos</Link>}
        />
        <DemoBanner />
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle>Role Interface Preview</CardTitle>
                <CardDescription>Explore the features available to this role.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {visibleItems.map((item) => (
                <div
                  className="rounded-lg border border-[color:var(--border)] bg-[var(--surface-muted)] p-4"
                  key={item.href}
                >
                  <item.icon className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />
                  <h2 className="mt-4 text-sm font-semibold text-[var(--foreground)]">
                    {item.title}
                  </h2>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
