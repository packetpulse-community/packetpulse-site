"use client";

import { PostCard } from "@/shared/ui/cards";
import { useFormatters, useT } from "@/shared/i18n";
import type { ForumThreadSummary } from "../api/forums.api";

// A forum thread in a list: the shared PostCard (title, mode chip, author and time, replies, status).
export function ThreadCard({ thread }: { thread: ForumThreadSummary }) {
  const t = useT();
  const f = useFormatters();
  const status = thread.acceptedReplyId
    ? ({ tone: "success", label: t("forums.status.answered") } as const)
    : thread.isLocked
      ? ({ tone: "neutral", label: t("forums.status.locked") } as const)
      : thread.isPinned
        ? ({ tone: "information", label: t("forums.status.pinned") } as const)
        : undefined;
  return (
    <PostCard
      title={thread.title}
      mode={t(`forums.mode.${thread.mode}`)}
      author={`${thread.author.firstName} ${thread.author.lastName} · ${thread.category.name}`}
      time={t("forums.card.lastReply", { date: f.date(thread.lastReplyAt) })}
      timeIso={thread.lastReplyAt}
      replies={thread._count.replies}
      status={status}
      href={`/forums/${thread.id}`}
    />
  );
}
