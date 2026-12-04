import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function SuperAdminUsersPage() {
  return (
    <>
      <PageHeader title="Users" eyebrow="Super Admin" />
      <EmptyState title="User directory is unavailable"
        description="Use the Firebase Console to manage sign-in accounts. Cafe membership and staff records control workspace access." />
    </>
  );
}
