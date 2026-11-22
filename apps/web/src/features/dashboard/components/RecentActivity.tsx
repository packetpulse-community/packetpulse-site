import { Bell } from "lucide-react";
import type { NotificationListResponse } from "@packetpulse/types";
import { describeNotification, notificationHref } from "@/features/notifications/lib/describe";
import { NotificationItem } from "@/shared/ui/cards";
import { EmptyState } from "@/shared/ui/primitives/EmptyState";
import { ErrorState } from "@/shared/ui/primitives/ErrorState";
import { formatIst } from "../lib/format-time";

// Recent activity (SCR-004): the newest notifications, the same sentences the bell shows. States per DES-001:
// error with retry, empty with one action, success with the list. (Loading is the route's loading.tsx.)
export function RecentActivity({ data, onRetry }: { data: NotificationListResponse | null; onRetry: () => void }) {
  return (
    <section aria-labelledby="activity-title" className="flex flex-col gap-3">
      <h2 id="activity-title" className="text-section text-text">
        Recent activity
      </h2>
      {data === null ? (
        <ErrorState title="We could not load your activity." description="Check your connection and try again. Nothing was lost." retry={{ label: "Try again", onClick: onRetry }} />
      ) : data.items.length === 0 ? (
        <EmptyState
          as="h3"
          icon={<Bell />}
          title="No activity yet."
          description="Replies to your questions, accepted answers and certificates appear here. Ask or answer a question to get started."
          action={{ label: "Open the forums", href: "/forums" }}
        />
      ) : (
        <ul className="flex flex-col gap-3" data-testid="recent-activity">
          {data.items.map((n) => (
            <NotificationItem
              key={n.id}
              title={describeNotification(n.type, n.payload)}
              time={formatIst(n.createdAt)}
              timeIso={n.createdAt}
              unread={!n.readAt}
              href={notificationHref(n.type, n.payload)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
