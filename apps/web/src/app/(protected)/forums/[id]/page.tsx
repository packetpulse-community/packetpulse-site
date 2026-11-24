import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { ApiError } from "@/shared/api/http-client";
import { forumsServerApi } from "@/features/forums/api/forums.api";
import { ReplySection } from "@/features/forums/components/ReplySection";
import { ThreadModerationControls } from "@/features/forums/components/ThreadModerationControls";
import { ThreadReportButton } from "@/features/forums/components/ThreadReportButton";
import { ReputationLine } from "@/features/forums/components/ReputationLine";
import { Badge } from "@/shared/ui/primitives/Badge";
import { PageHeader } from "@/shared/components/PageHeader";
import { BreadcrumbTitle } from "@/shared/components/Breadcrumbs";
import { getLocale, getT } from "@/shared/i18n/server";
import { formatCompact, formatDate, formatNumber } from "@/shared/i18n/format";

// SCR-011 Thread (Document 3): "Answer, vote, follow, report, accept". Answer, report and accept exist.
// "Useful" votes and Follow need schema that another session adds; the reply row already has the one place
// (ReplySection) where those controls belong, so adding them later does not change this page.
// The breadcrumb (Home > Forums > the thread's own title) replaces a separate back link.
export default async function ThreadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getT();
  const locale = await getLocale();
  const cookieHeader = (await cookies()).toString();
  let thread;
  try {
    thread = await forumsServerApi.getThread(id, cookieHeader);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error; // the section error screen offers Try again
  }
  const mode = t(`forums.mode.${thread.mode}`);

  return (
    <article className="flex flex-col gap-6">
      <BreadcrumbTitle title={thread.title} />
      <PageHeader icon={MessageSquare} title={thread.title} />
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-small text-text-secondary">
          <Badge variant="outline">{mode}</Badge>
          {thread.acceptedReplyId && <Badge variant="success">✓ {t("forums.thread.answered")}</Badge>}
          <span>{thread.category.name}</span>
          <span aria-hidden="true">·</span>
          <span className="[overflow-wrap:anywhere]">
            {thread.author.firstName} {thread.author.lastName}
          </span>
          <ReputationLine reputation={thread.author.reputation} />
          <span aria-hidden="true">·</span>
          <span title={formatNumber(thread.viewCount, locale)}>{t("forums.thread.views", { count: formatCompact(thread.viewCount, locale) })}</span>
        </div>
        <p className="text-small text-text-secondary">{t("forums.thread.lastReply", { date: formatDate(thread.lastReplyAt, locale) })}</p>
        <div className="flex flex-wrap items-center gap-2">
          <ThreadReportButton threadId={thread.id} authorId={thread.author.id} />
          <ThreadModerationControls threadId={thread.id} authorId={thread.author.id} isLocked={thread.isLocked} isPinned={thread.isPinned} />
        </div>
      </div>

      <p className="max-w-[75ch] whitespace-pre-wrap text-body leading-relaxed [overflow-wrap:anywhere]">{thread.content}</p>

      <ReplySection threadId={thread.id} threadAuthorId={thread.author.id} replies={thread.replies} isLocked={thread.isLocked} />
    </article>
  );
}
