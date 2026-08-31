import { CreditCard, PauseCircle, RefreshCcw, Settings } from "lucide-react";
import { DataTable } from "@/components/analytics/DataTable";
import { StatCard } from "@/components/analytics/StatCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";
import { subscriptionRows } from "@/data/mock/superAdmin";

export default function SuperAdminSubscriptionsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Demo interface for subscription assignment, trial status, renewal visibility and plan usage."
        eyebrow="Super Admin"
        title="Subscriptions"
      />
      <DemoBanner />
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard helper="Demo paid status" icon={CreditCard} label="Paid Cafes" value="12" />
        <StatCard helper="Demo trial status" icon={RefreshCcw} label="Trial Cafes" value="6" />
        <StatCard helper="Manual action preview" icon={Settings} label="Plan Changes" value="Prepared" />
        <StatCard helper="No billing backend" icon={PauseCircle} label="Suspension Flow" value="Planned" />
      </section>
      <Card>
        <CardHeader>
          <CardTitle>Subscription Actions</CardTitle>
          <CardDescription>
            Buttons prepare the interface only. Payment and subscription automation are not implemented yet.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button>Assign Subscription</Button>
          <Button variant="outline">Upgrade Plan</Button>
          <Button variant="outline">Downgrade Plan</Button>
          <Button variant="outline">Activate</Button>
          <Button variant="outline">Suspend</Button>
          <Badge variant="warning">Backend under development</Badge>
        </CardContent>
      </Card>
      <DataTable
        columns={["Cafe", "Plan", "Status", "Renewal Date", "Plan Usage"]}
        description="Demo subscription management table for future platform operations."
        rows={subscriptionRows}
        title="Subscription Management"
      />
    </div>
  );
}
