import type { AdminActivityAction } from "@packetpulse/types";
import { ChartFrame, SERIES_OTHER, seriesAt } from "@/shared/ui/charts";
import { EmptyState } from "@/shared/ui/primitives/EmptyState";
import { buildActivitySegments } from "./activity-chart-logic";

interface ActivityDistributionChartProps {
  data: { action: AdminActivityAction; count: number }[];
}

const ACTION_LABELS: Partial<Record<AdminActivityAction, string>> = {
  user_approved: "User approvals",
  user_unapproved: "User unapprovals",
  user_roles_changed: "Role changes",
  user_deleted: "User deletions",
  resource_approved: "Resource approvals",
  resource_unapproved: "Resource unapprovals",
  recording_approved: "Recording approvals",
  recording_unapproved: "Recording unapprovals",
  blog_approved: "Blog approvals",
  blog_unapproved: "Blog unapprovals",
  forum_thread_locked: "Thread locks",
  forum_thread_unlocked: "Thread unlocks",
  forum_thread_pinned: "Thread pins",
  forum_thread_unpinned: "Thread unpins",
  forum_thread_deleted: "Thread deletions",
  quiz_created: "Quizzes created",
  quiz_updated: "Quiz updates",
  quiz_deleted: "Quiz deletions",
  user_data_cleaned: "User data clean-ups",
  users_data_bulk_cleaned: "Bulk data clean-ups",
  site_settings_changed: "Settings changes",
  admin_registered: "Admin sign-ups",
};

// Series colours come from the module accents (Document 2 section 10), never from status colours. Colour is
// never the only cue: every segment has a text legend with its count and share, and ChartFrame adds a text
// summary and a data table.
const segmentClass = (i: number, isOther: boolean) => (isOther ? SERIES_OTHER : seriesAt(i));

const SEGMENT_GAP = 2;

const RADIUS = 60;
const STROKE_WIDTH = 24;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// Real donut chart built from the new admin_activity_logs table, grouped by action
// type — the old dashboard's "Activity Distribution" pie read a field the backend
// never sent and always rendered 4 hardcoded placeholder-colored quadrants with no
// labels or real data behind them (confirmed via code audit).
export function ActivityDistributionChart({ data }: ActivityDistributionChartProps) {
  const segments = buildActivitySegments(data, ACTION_LABELS);
  const total = segments.reduce((sum, d) => sum + d.count, 0);

  if (total === 0) {
    return (
      <EmptyState
        as="h3"
        title="No admin activity yet"
        description="Admin actions are counted here once they happen."
        action={{ label: "View logs", href: "/admin/logs" }}
      />
    );
  }

  let cumulative = 0;
  const top = segments.reduce((best, d) => (d.count > best.count ? d : best), segments[0]!);

  return (
    <ChartFrame
      headingLevel="h2"
      title="Activity distribution"
      unit="Admin actions, count and share"
      summary={`${total.toLocaleString("en-IN")} admin actions in this range. The most common was ${top.label} with ${top.count.toLocaleString("en-IN")} (${Math.round((top.count / total) * 100)}%).`}
      table={{
        columns: ["Action", "Count", "Share"],
        rows: segments.map((s) => [s.label, s.count, `${Math.round((s.count / total) * 100)}%`]),
      }}
    >
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:justify-center">
        <svg viewBox="0 0 160 160" className="h-40 w-40 shrink-0 -rotate-90" aria-hidden="true">
          {segments.map((segment, i) => {
            const fraction = segment.count / total;
            const full = fraction * CIRCUMFERENCE;
            const dash = Math.max(full - (segments.length > 1 ? SEGMENT_GAP : 0), 0.5);
            const offset = cumulative;
            cumulative += full;
            const { stroke } = segmentClass(i, segment.isOther);
            return (
              <circle
                key={segment.key}
                cx="80"
                cy="80"
                r={RADIUS}
                fill="none"
                className={stroke}
                strokeWidth={STROKE_WIDTH}
                strokeDasharray={`${dash} ${CIRCUMFERENCE - dash}`}
                strokeDashoffset={-offset}
              >
                <title>{`${segment.label}: ${segment.count}`}</title>
              </circle>
            );
          })}
        </svg>
        <ul className="flex flex-col gap-2 text-sm" aria-label="Legend">
          {segments.map((segment, i) => (
            <li key={segment.key} className="flex items-center gap-2">
              <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${segmentClass(i, segment.isOther).swatch}`} />
              <span className="text-text">{segment.label}</span>
              <span className="text-text-secondary tabular-nums">
                {segment.count} ({Math.round((segment.count / total) * 100)}%)
              </span>
            </li>
          ))}
        </ul>
      </div>
    </ChartFrame>
  );
}
