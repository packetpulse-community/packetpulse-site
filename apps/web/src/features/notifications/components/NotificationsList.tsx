"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bell, CheckCheck } from "lucide-react";
import { notificationsApi } from "../api/notifications.api";
import { describeNotification, notificationHref } from "../lib/describe";
import { NotificationItem } from "@/shared/ui/cards";
import { Button } from "@/shared/ui/primitives/Button";
import { EmptyState } from "@/shared/ui/primitives/EmptyState";
import { ErrorState } from "@/shared/ui/primitives/ErrorState";
import { Skeleton } from "@/shared/ui/primitives/Skeleton";

const PAGE_SIZE = 20;

const timeFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });

// SCR-013: the member's notifications, newest first, with an unread marker and "Mark all read".
export function NotificationsList() {
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["notifications", "list", page],
    queryFn: () => notificationsApi.list(page, PAGE_SIZE),
    placeholderData: (prev) => prev,
  });

  const markAll = useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    onError: () => toast.error("Could not mark your notifications as read. Try again."),
  });
  const markOne = useMutation({
    mutationFn: notificationsApi.markRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  if (isPending) {
    return (
      <div role="status" aria-label="Loading notifications" className="flex flex-col gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <ErrorState
        title="We could not load your notifications."
        description="Check your connection and try again. Your notifications are safe."
        retry={{ label: "Try again", onClick: () => void refetch() }}
      />
    );
  }
  if (data.total === 0) {
    return (
      <EmptyState
        icon={<Bell />}
        title="No notifications yet."
        description="Replies to your threads, comments on your posts, approvals and certificates will show up here."
        action={{ label: "Go to the dashboard", href: "/dashboard" }}
      />
    );
  }

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {data.unreadCount === 0 ? "You are all caught up." : `${data.unreadCount} unread`}
        </p>
        <Button
          variant="outline"
          size="sm"
          disabled={data.unreadCount === 0 || markAll.isPending}
          onClick={() => markAll.mutate()}
        >
          <CheckCheck className="h-4 w-4" aria-hidden="true" />
          {markAll.isPending ? "Marking…" : "Mark all read"}
        </Button>
      </div>

      <ul className="flex flex-col gap-2">
        {data.items.map((n) => {
          const unread = n.readAt === null;
          const href = notificationHref(n.type, n.payload);
          const text = describeNotification(n.type, n.payload);
          return (
            <NotificationItem
              key={n.id}
              title={text}
              time={timeFormat.format(new Date(n.createdAt))}
              timeIso={n.createdAt}
              unread={unread}
              href={href ?? undefined}
              onOpen={() => unread && markOne.mutate(n.id)}
              actions={
                unread ? (
                  <button
                    type="button"
                    onClick={() => markOne.mutate(n.id)}
                    className="min-h-10 rounded-grove-control px-2 text-xs text-primary-text underline-offset-4 hover:underline [@media(pointer:coarse)]:min-h-11"
                  >
                    Mark read
                  </button>
                ) : undefined
              }
            />
          );
        })}
      </ul>

      {totalPages > 1 && (
        <nav aria-label="Notification pages" className="flex items-center justify-center gap-3">
          <Button variant="glass" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button variant="glass" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </nav>
      )}
    </div>
  );
}
