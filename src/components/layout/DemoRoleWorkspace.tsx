import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";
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
    <DashboardShell role={role}>
      <div className="space-y-6">
        <PageHeader
          description={`${roleConfig.description} This demo route uses frontend sample data only and does not grant production access.`}
          eyebrow="Demo Mode"
          title={`${roleConfig.label} Preview`}
        />
        <DemoBanner />
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle>Role Interface Preview</CardTitle>
                <CardDescription>
                  Demo navigation is separate from Firebase-backed authorization.
                </CardDescription>
              </div>
              <Badge variant="warning">Not production access</Badge>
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
                  <p className="mt-2 text-sm leading-6 text-[var(--muted-foreground)]">
                    Preview route prepared for the TasteTrack interface.
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
