"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { AdminActivityAction } from "@packetpulse/types";
import {
  DataTable,
  type DataTableColumn,
} from "@/shared/ui/primitives/DataTable";
import { adminClientApi, type AdminActivityLogEntry } from "../api/admin.api";
import { ErrorState } from "@/shared/ui/primitives/ErrorState";
import { humaniseAction } from "./activity-chart-logic";

const ACTION_LABELS: Record<AdminActivityAction, string> = {
  user_approved: "Approved user",
  user_unapproved: "Unapproved user",
  user_roles_changed: "Changed roles",
  user_deleted: "Deleted user",
  resource_approved: "Approved resource",
  resource_unapproved: "Unapproved resource",
  recording_approved: "Approved recording",
  recording_unapproved: "Unapproved recording",
  blog_approved: "Approved blog post",
  blog_unapproved: "Unapproved blog post",
  forum_thread_locked: "Locked forum thread",
  forum_thread_unlocked: "Unlocked forum thread",
  forum_thread_pinned: "Pinned forum thread",
  forum_thread_unpinned: "Unpinned forum thread",
  forum_thread_deleted: "Deleted forum thread",
  quiz_created: "Created quiz",
  quiz_updated: "Updated quiz",
  quiz_deleted: "Deleted quiz",
  user_data_cleaned: "Cleaned user data",
  users_data_bulk_cleaned: "Bulk-cleaned user data",
  site_settings_changed: "Changed site settings",
  admin_registered: "Registered admin",
};

function describeDetails(entry: AdminActivityLogEntry): string {
  const details = entry.details ?? {};
  if (typeof details.title === "string") return details.title;
  if (typeof details.email === "string") return details.email;
  if (Array.isArray(details.changedKeys))
    return `Changed: ${details.changedKeys.join(", ")}`;
  if (typeof details.dataType === "string")
    return `Cleaned: ${details.dataType}`;
  return entry.targetType;
}

// Real audit trail, backed by the new admin_activity_logs table — the old
// dashboard's "Recent Activity" table called a route (`/admin/activity`) that
// was never registered server-side and was permanently empty.
export function RecentActivityTable() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "activity", { page, limit: pageSize }],
    queryFn: () => adminClientApi.activity({ page, limit: pageSize }),
  });

  const columns: DataTableColumn<AdminActivityLogEntry>[] = [
    {
      field: "createdAt",
      header: "Time",
      render: (value) => new Date(value as string).toLocaleString(),
    },
    {
      field: "actor",
      header: "User",
      sortable: false,
      render: (_, row) =>
        row.actor ? `${row.actor.firstName} ${row.actor.lastName}` : "System",
    },
    {
      field: "action",
      header: "Action",
      sortable: false,
      render: (value) =>
        ACTION_LABELS[value as AdminActivityAction] ?? humaniseAction(String(value)),
    },
    {
      field: "details",
      header: "Details",
      sortable: false,
      render: (_, row) => (
        <span className="text-muted-foreground">{describeDetails(row)}</span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {isError && (
        <ErrorState
          title="We could not load the admin activity."
          description="Check your connection and try again. Nothing was changed."
          retry={{ label: "Try again", onClick: () => void refetch() }}
        />
      )}
      <DataTable
        caption="Recent activity"
        columns={columns}
        data={data?.data ?? []}
        isLoading={isLoading}
        serverSide
        hideSearch
        totalItems={data?.total ?? 0}
        page={page}
        pageSize={pageSize}
        onPageChange={(nextPage, nextSize) => {
          setPage(nextPage);
          setPageSize(nextSize);
        }}
        rowKey={(row) => row.id}
      />
    </div>
  );
}
