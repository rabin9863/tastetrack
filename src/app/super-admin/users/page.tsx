import { DataTable } from "@/components/analytics/DataTable";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { PageHeader } from "@/components/ui/PageHeader";
import { userRows } from "@/data/mock/superAdmin";

export default function SuperAdminUsersPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Demo user oversight view for roles, cafes and invitation status."
        eyebrow="Super Admin"
        title="Users"
      />
      <DemoBanner />
      <DataTable
        columns={["User", "Role", "Cafe", "Status"]}
        description="Production role enforcement will be implemented with Firebase Auth and security rules later."
        rows={userRows}
        title="User Access Preview"
      />
    </div>
  );
}
