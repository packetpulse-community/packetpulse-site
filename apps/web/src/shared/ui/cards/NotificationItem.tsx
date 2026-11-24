"use client";

import { CardLink, CardMeta, CARD_BASE, CARD_INTERACTIVE } from "./CardFrame";
import { cn } from "@/shared/utils/cn";
import { useT } from "@/shared/i18n";

// Notification item (Document 2 section 8): title, message, time, unread marker; action: open the record.
// No sensitive data in previews: the caller passes already-safe text. The unread marker is a dot plus the
// words "Unread" for assistive technology, and a bold title (never colour alone).
export interface NotificationItemProps {
  title: string;
  message?: string;
  time: string;
  timeIso?: string;
  unread: boolean;
  /** The record to open; makes the title the card's one main link. */
  href?: string;
  onOpen?: () => void;
  /** Extra controls (for example "Mark read"). They sit above the main link. */
  actions?: React.ReactNode;
  className?: string;
}

export function NotificationItem({ title, message, time, timeIso, unread, href, onOpen, actions, className }: NotificationItemProps) {
  const t = useT();
  const heading = (
    <p className={cn("text-body text-text", unread ? "font-semibold" : "font-normal text-text-secondary")}>
      {unread && <span className="sr-only">{t("ui.notification.unreadPrefix")} </span>}
      {href ? (
        <CardLink href={href} onClick={onOpen}>
          {title}
        </CardLink>
      ) : (
        title
      )}
    </p>
  );
  return (
    <li className={cn(CARD_BASE, "flex-row items-start gap-3", href && CARD_INTERACTIVE, className)}>
      <span
        aria-hidden="true"
        className={cn("mt-2 h-2.5 w-2.5 shrink-0 rounded-full", unread ? "bg-primary" : "border border-control")}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {heading}
        {message && <CardMeta>{message}</CardMeta>}
        <CardMeta className="text-xs">
          <time dateTime={timeIso}>{time}</time>
        </CardMeta>
      </div>
      {actions && <div className="relative z-10 shrink-0">{actions}</div>}
    </li>
  );
}
