"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bell } from "lucide-react";
import { useT } from "@/shared/i18n/I18nProvider";
import { notificationsApi } from "../api/notifications.api";
import { useRealtime } from "@/shared/hooks/useRealtime";
import { describeNotification } from "../lib/describe";

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const t = useT();

  const { data } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => notificationsApi.list(),
  });
  const notifications = data?.items;

  const { data: unread } = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: notificationsApi.unreadCount,
  });

  useRealtime((payload) => {
    const n = payload as { type: string; payload: Record<string, unknown> };
    toast(describeNotification(n.type, n.payload, t));
  });

  async function handleMarkRead(id: string) {
    await notificationsApi.markRead(id);
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={unread?.count ? t("notifications.labelUnread", { count: unread.count }) : t("notifications.label")}
        className="relative flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-primary"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {!!unread?.count && (
          <span aria-hidden="true" className="tabular-nums absolute end-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] text-destructive-foreground">
            {unread.count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute end-0 top-10 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-grove-card border border-border bg-card p-2 text-card-foreground shadow-xl">
          <ul className="flex max-h-96 flex-col gap-1 overflow-y-auto">
            {notifications?.map((n) => (
              <li key={n.id}>
                <button
                  onClick={() => handleMarkRead(n.id)}
                  className={`w-full rounded-grove-tag px-2 py-2 text-start text-sm hover:bg-accent ${n.readAt ? "text-muted-foreground" : "font-medium"}`}
                >
                  {describeNotification(n.type, n.payload, t)}
                </button>
              </li>
            ))}
            {(!notifications || notifications.length === 0) && (
              <li className="px-2 py-4 text-center text-sm text-muted-foreground">{t("notifications.empty")}</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
