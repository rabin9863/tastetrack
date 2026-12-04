"use client";

import { useCallback, useState } from "react";
import { Plus } from "lucide-react";
import { BranchField, TextField } from "@/components/operations/Fields";
import { OperationEditor } from "@/components/operations/OperationEditor";
import { OperationNotice, OperationsList, RecordBadge, searchPage } from "@/components/operations/OperationsList";
import { StaffEditor } from "@/components/operations/StaffEditor";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { ROLE_LABELS } from "@/constants/roles";
import { useCorePage } from "@/hooks/useCorePage";
import { useCafeWorkspace } from "@/providers/CafeWorkspaceProvider";
import { formatDate } from "@/services/cafeService";
import type { CoreCursor } from "@/services/coreFirestore";
import { listStaffProfiles, readStaffMemberships, setStaffStatus } from "@/services/staffService";
import type { StaffProfile } from "@/types/coreDomain";

type Editor = { type: "create" } | { type: "edit" | "status"; staff: StaffProfile };

export default function StaffPage() {
  const workspace = useCafeWorkspace();
  const cafeId = workspace?.activeCafe.id ?? "";
  const branches = workspace?.branches ?? [];
  const [editor, setEditor] = useState<Editor | null>(null);
  const [search, setSearch] = useState("");
  const [branch, setBranch] = useState("");
  const [notice, setNotice] = useState("");
  const read = useCallback(async (cursor: CoreCursor | null) => {
    const page = await listStaffProfiles(cafeId, branch || undefined, cursor);
    const members = await readStaffMemberships(cafeId, page.rows.flatMap(({ userId }) => userId ? [userId] : []));
    return { ...page, memberships: new Map(members.map((entry) => [entry.userId, entry])) };
  }, [branch, cafeId]);
  const list = useCorePage(JSON.stringify([cafeId, branch]), read);
  const rows = searchPage(list.data?.rows ?? [], search, ({ displayName, jobTitle }) => [displayName, jobTitle]);
  const names = new Map(branches.map((entry) => [entry.id, entry.name]));
  const createButton = <Button onClick={() => setEditor({ type: "create" })}><Plus className="size-4" /> Add staff record</Button>;

  function saved() {
    setNotice("Staff record saved.");
    list.refresh(editor?.type === "create");
  }

  return (
    <>
      <PageHeader title="Staff" description="Manage employee records and see which employees have login access." actions={createButton} />
      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <TextField label="Search this page" type="search" placeholder="Name or job title" value={search} onChange={(event) => setSearch(event.target.value)} />
        <BranchField branches={branches} emptyLabel="All branches" value={branch} onChange={(event) => setBranch(event.target.value)} />
      </div>
      <OperationNotice message={notice} />
      <OperationsList<StaffProfile> {...list} title="Staff records" rows={rows}
        emptyTitle={search || branch ? "No matching staff records" : "No staff records yet"}
        emptyDescription={search || branch ? "Change the filters or browse the other pages." : "Add employee records for the people who work at this cafe."}
        emptyAction={!search && !branch && createButton} columns={[
          { label: "Staff member", cell: (row) => <div className="flex items-center gap-3"><Avatar name={row.displayName} className="size-8" />{row.displayName}</div> },
          { label: "Job title", cell: (row) => row.jobTitle || "—" },
          { label: "Branch", cell: (row) => {
            const primary = row.defaultBranchId ? (names.get(row.defaultBranchId) || "Assigned branch") : "Unassigned";
            const other = row.branchIds.filter((id) => id !== row.defaultBranchId).length;
            return other ? <>{primary} <span className="text-xs text-slate-500">+{other}</span></> : primary;
          } },
          { label: "Login access", cell: (row) => {
            const member = row.userId ? list.data?.memberships.get(row.userId) : undefined;
            return member ? <Badge variant={member.status === "active" ? "info" : "warning"}>
              {ROLE_LABELS[member.role]}{member.status === "active" ? "" : ` · ${member.status}`}
            </Badge> : <Badge>No login access</Badge>;
          } },
          { label: "Employment", cell: (row) => <RecordBadge status={row.employmentStatus} /> },
          { label: "Joined", cell: (row) => formatDate(row.joinedAt) },
          { label: "Actions", cell: (row) => <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => setEditor({ type: "edit", staff: row })}>Edit</Button>
            <Button size="sm" variant="outline" onClick={() => setEditor({ type: "status", staff: row })}>
              {row.employmentStatus === "active" ? "Deactivate" : "Activate"}
            </Button>
          </div> },
        ]} />
      {(editor?.type === "create" || editor?.type === "edit") && <StaffEditor cafeId={cafeId}
        staff={editor.type === "edit" ? editor.staff : undefined} branches={branches} onClose={() => setEditor(null)} onSuccess={saved} />}
      {editor?.type === "status" && <OperationEditor
        title={editor.staff.employmentStatus === "active" ? "Deactivate staff record" : "Activate staff record"}
        description={editor.staff.employmentStatus === "active"
          ? `${editor.staff.displayName} will be marked inactive. Sign-in access is managed through the cafe membership.` : editor.staff.displayName}
        destructive={editor.staff.employmentStatus === "active"}
        submitLabel={editor.staff.employmentStatus === "active" ? "Deactivate" : "Activate"}
        onClose={() => setEditor(null)} onSuccess={saved}
        onSave={async () => setStaffStatus(cafeId, editor.staff.id, editor.staff.employmentStatus === "active" ? "inactive" : "active")} />}
    </>
  );
}
