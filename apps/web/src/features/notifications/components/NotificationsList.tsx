"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bell, CheckCheck } from "lucide-react";
import { notificationsApi } from "../api/notifications.api";
import { describeNotification, notificationHref } from "../lib/describe";
import { useFormatters, useT } from "@/shared/i18n";
import { NotificationItem } from "@/shared/ui/cards";
import { Button } from "@/shared/ui/primitives/Button";
import { EmptyState } from "@/shared/ui/primitives/EmptyState";
import { ErrorState } from "@/shared/ui/primitives/ErrorState";
import { Skeleton } from "@/shared/ui/primitives/Skeleton";

const PAGE_SIZE = 20;

// SCR-013 (Document 3): "List, mark all read". Newest first, an unread marker that is a dot plus words, one
// main link per item, and every state of DES-001: loading skeleton, empty, error with retry, the list, and a
// calm "all caught up" success after Mark all read. A failed Mark all read keeps the list and says so inline.
export function NotificationsList() {
  const t = useT();
  const f = useFormatters();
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
  });
  const markOne = useMutation({
    mutationFn: notificationsApi.markRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    onError: () => toast.error(t("notifications.markOneFailed")),
  });

  if (isPending) {
    return (
      <div role="status" aria-label={t("notifications.loading")} className="flex flex-col gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <ErrorState
        title={t("notifications.error.title")}
        description={t("notifications.error.body")}
        retry={{ label: t("common.tryAgain"), onClick: () => void refetch() }}
      />
    );
  }
  if (data.total === 0) {
    return (
      <EmptyState
        icon={<Bell />}
        title={t("notifications.empty.title")}
        description={t("notifications.empty.body")}
        action={{ label: t("notifications.empty.action"), href: "/dashboard" }}
      />
    );
  }

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-small text-text-secondary tabular-nums" aria-live="polite">
          {data.unreadCount === 0 ? t("notifications.caughtUp") : t("notifications.unreadCount", { count: f.number(data.unreadCount) })}
        </p>
        <Button variant="outline" size="sm" disabled={data.unreadCount === 0 || markAll.isPending} onClick={() => markAll.mutate()}>
          <CheckCheck className="h-4 w-4" aria-hidden="true" />
          {markAll.isPending ? t("notifications.marking") : t("notifications.markAll")}
        </Button>
      </div>
      {markAll.isError && (
        <p role="alert" className="text-small text-danger">
          ⚠ {t("notifications.markAllFailed")}
        </p>
      )}

      <ul className="flex flex-col gap-2">
        {data.items.map((n) => {
          const unread = n.readAt === null;
          const href = notificationHref(n.type, n.payload);
          return (
            <NotificationItem
              key={n.id}
              title={describeNotification(n.type, n.payload, t)}
              time={f.dateTime(n.createdAt)}
              timeIso={n.createdAt}
              unread={unread}
              href={href ?? undefined}
              onOpen={() => unread && markOne.mutate(n.id)}
              actions={
                unread ? (
                  <button
                    type="button"
                    onClick={() => markOne.mutate(n.id)}
                    className="min-h-10 rounded-grove-control px-2 text-xs text-primary-text underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus [@media(pointer:coarse)]:min-h-11"
                  >
                    {t("notifications.markRead")}
                  </button>
                ) : undefined
              }
            />
          );
        })}
      </ul>

      {totalPages > 1 && (
        <nav aria-label={t("notifications.pages")} className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-small text-text-secondary tabular-nums">
            {t("common.showing", {
              from: f.number((data.page - 1) * data.pageSize + 1),
              to: f.number((data.page - 1) * data.pageSize + data.items.length),
              total: f.number(data.total),
            })}
          </p>
          <div className="flex gap-2">
            <Button variant="glass" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              {t("common.previous")}
            </Button>
            <Button variant="glass" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
              {t("common.next")}
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}
