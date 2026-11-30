import React from "react";
import { Plus, FileSpreadsheet, Pencil, Trash2, UserCheck, UserX } from "lucide-react";
import { useNavigate, useLocation } from "react-router";
import { useSelector } from "react-redux";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/app/api/apislice";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import DataTable from "@/components/shared/DataTable";
import ImportExcelModal from "./ImportExcelModel";

/* ── API ── */
const fetchMembers = async ({ page, limit, searchTerm, filters, sort, extraParams }) => {
  const { scopedModeratorId } = extraParams;

  if (scopedModeratorId) {
    const res = await api.get(`/moderators/${scopedModeratorId}/members`);
    let arr = res.data?.data ?? [];
    if (arr.length > 0 && arr[0].member) arr = arr.map((a) => a.member ?? a);
    return { data: arr, total: arr.length, totalPages: Math.max(1, Math.ceil(arr.length / limit)) };
  }

  const params = { page, limit };
  if (searchTerm) params.q = searchTerm;
  if (filters.region !== "All") params.region = filters.region;
  if (filters.city !== "All") params.city = filters.city;
  if (filters.status !== "All") params.status = filters.status;
  if (filters.department !== "All") params.department = filters.department;
  if (filters.study_year !== "All") params.study_year = filters.study_year;
  if (filters.moderator !== "All") params.moderator = filters.moderator;
  if (sort) {
    params.sortBy = sort.key;
    params.sortDir = sort.dir;
  }

  const res = await api.get("/members", { params });
  return {
    data: res.data?.data ?? [],
    total: res.data?.total ?? 0,
    totalPages: res.data?.totalPages ?? 1,
  };
};

const bulkUpdateStatus = (ids, status) => api.patch("/members/bulk-status", { ids, status });
const bulkDeleteMembers = (ids) => api.post("/members/bulk-delete", { ids });

const fetchModerators = async () => {
  const res = await api.get("/moderators");
  return res.data?.data ?? [];
};

const formatDate = (d) => (d ? new Date(d).toLocaleDateString() : "N/A");

const StatusPill = ({ status = "Active" }) => {
  const map = {
    Active: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-100 dark:border-emerald-800",
    Inactive: "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/40 dark:text-red-100 dark:border-red-800",
    pending: "bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/40 dark:text-yellow-100 dark:border-yellow-800",
  };
  return (
    <span className={cn("px-3 py-1 rounded-full text-xs font-medium border", map[status] ?? "bg-muted text-foreground border-border")}>
      {status}
    </span>
  );
};

/* ── Column definitions ── */
const columns = [
  {
    key: "member",
    header: "Member",
    exportHeader: "FullName",
    exportValue: (m) => `${m.first_name ?? ""} ${m.last_name ?? ""}`.trim(),
    render: (m) => (
      <div className="flex items-center gap-3">
        {m.Profile_picture ? (
          <Avatar className="w-10 h-10 rounded-md">
            <AvatarImage src={m.Profile_picture} alt={m.first_name || "Profile"} />
            <AvatarFallback>{(m.first_name?.[0] ?? "").toUpperCase()}</AvatarFallback>
          </Avatar>
        ) : (
          <div className="w-10 h-10 rounded-md flex items-center justify-center font-medium text-white shadow-sm bg-gradient-to-br from-orange-500 to-indigo-600">
            {(m.first_name?.[0] ?? "").toUpperCase()}
          </div>
        )}
        <div>
          <div className="font-medium">{m.first_name} {m.last_name}</div>
          <div className="text-xs text-muted-foreground">{m.email || m.phone || "No contact"}</div>
        </div>
      </div>
    ),
  },
  { key: "code", header: "Code", sortable: true, exportValue: (m) => m.code ?? "", render: (m) => m.code },
  { key: "department", header: "Department", exportValue: (m) => m.department ?? "", render: (m) => m.department || "—" },
  { key: "region", header: "Region", exportValue: (m) => m.region ?? "", render: (m) => m.region || "N/A" },
  { key: "join_date", header: "Joined", sortable: true, exportHeader: "JoinDate", exportValue: (m) => formatDate(m.join_date), render: (m) => formatDate(m.join_date) },
  { key: "status", header: "Status", exportValue: (m) => m.status ?? "", render: (m) => <StatusPill status={m.status || "Active"} /> },
];

export default function MemberTable() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [showImportModal, setShowImportModal] = React.useState(false);

  const urlParams = new URLSearchParams(location.search);
  const urlModeratorId = urlParams.get("moderatorId");

  const authUser = useSelector((s) => s.auth.user);
  const userRoleName = (authUser?.role?.role || authUser?.role?.plural || "").toLowerCase();
  const userIsModerator = /moderator/i.test(userRoleName);
  const userIsAdmin = /admin/i.test(userRoleName);
  const scopedModeratorId = urlModeratorId || (userIsModerator ? authUser?.id : null);

  // ── Row-level permissions ──
  // Moderators can only open/edit members assigned to them; only admins can delete.
  const canView = (m) => !userIsModerator || m.moderator_id === authUser?.id;
  const canEdit = (m) => userIsAdmin || (userIsModerator && m.moderator_id === authUser?.id);
  const canDelete = () => userIsAdmin;

  const refetchMembers = () => queryClient.invalidateQueries({ queryKey: ["members"] });

  const { data: moderatorsData } = useQuery({
    queryKey: ["moderators-for-filter"],
    queryFn: fetchModerators,
    staleTime: 60_000,
    enabled: !userIsModerator,
  });
  const moderators = moderatorsData ?? [];

  const filters = [
    { key: "region", label: "Region", options: "derive", deriveField: "region" },
    { key: "city", label: "City", options: "derive", deriveField: "city" },
    { key: "status", label: "Status", options: ["Active", "Inactive", "pending"] },
    { key: "department", label: "Department", options: "derive", deriveField: "department" },
    { key: "study_year", label: "Study Year", allLabel: "All Years", options: ["1", "2", "3", "4", "5"] },
    ...(!userIsModerator && moderators.length > 0
      ? [{
          key: "moderator",
          label: "Moderator",
          allLabel: "All Moderators",
          options: moderators.map((mod) => ({
            value: mod.id,
            label: `${mod.first_name} ${mod.last_name}`,
          })),
        }]
      : []),
  ];

  return (
    <>
      <DataTable
        title="Members"
        subtitle="Manage club members and their profiles."
        queryKey="members"
        fetchFn={fetchMembers}
        extraParams={{ scopedModeratorId }}
        columns={columns}
        rowKey={(m) => m.uuid || m.id}
        onRowClick={(m) => navigate(`/dashboard/members/${m.uuid || m.id}`)}
        searchPlaceholder="Search by name, email or code..."
        filters={filters}
        defaultSort={{ key: "join_date", dir: "desc" }}
        exportable
        exportFileName="members-export.xlsx"
        exportSheetName="Members"
        onAddNew={() => navigate("/dashboard/members/new")}
        addNewLabel="Add Member"
        addNewIcon={Plus}
        actions={[
          { label: "Import Excel", icon: FileSpreadsheet, onClick: () => setShowImportModal(true) },
        ]}
        emptyMessage="No members found."
        // Row-level permissions
        canView={canView}
        canSelect={canEdit}
        rowActions={[
          {
            icon: Pencil,
            label: "Edit",
            show: canEdit,
            onClick: (m) => navigate(`/dashboard/members/${m.uuid || m.id}/edit`),
          },
          {
            icon: Trash2,
            label: "Delete",
            show: canDelete,
            onClick: async (m) => {
              if (!window.confirm(`Delete ${m.first_name} ${m.last_name}?`)) return;
              await api.delete(`/members/${m.uuid || m.id}`);
              refetchMembers();
            },
          },
        ]}
        // Bulk actions (only offered to admins — canSelect already hides
        // checkboxes from moderators on rows they don't own)
        selectable={userIsAdmin || userIsModerator}
        bulkActions={
          userIsAdmin
            ? [
                {
                  label: "Mark Active",
                  icon: UserCheck,
                  onClick: async (selected, { clearSelection }) => {
                    await bulkUpdateStatus(selected.map((m) => m.uuid || m.id), "Active");
                    clearSelection();
                    refetchMembers();
                  },
                },
                {
                  label: "Mark Inactive",
                  icon: UserX,
                  variant: "outline",
                  onClick: async (selected, { clearSelection }) => {
                    await bulkUpdateStatus(selected.map((m) => m.uuid || m.id), "Inactive");
                    clearSelection();
                    refetchMembers();
                  },
                },
                {
                  label: "Delete Selected",
                  icon: Trash2,
                  variant: "destructive",
                  onClick: async (selected, { clearSelection }) => {
                    if (!window.confirm(`Delete ${selected.length} members?`)) return;
                    await bulkDeleteMembers(selected.map((m) => m.uuid || m.id));
                    clearSelection();
                    refetchMembers();
                  },
                },
              ]
            : []
        }
      />
      <ImportExcelModal isOpen={showImportModal} onClose={() => setShowImportModal(false)} />
    </>
  );
}