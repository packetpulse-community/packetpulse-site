import { FORUM_MODE_LABELS } from "@packetpulse/types";
import { PostCard } from "@/shared/ui/cards";
import type { ForumThreadSummary } from "../api/forums.api";

// A forum thread in a list: the shared PostCard (title, mode chip, author and time, replies, status).
export function ThreadCard({ thread }: { thread: ForumThreadSummary }) {
  const status = thread.acceptedReplyId
    ? ({ tone: "success", label: "Answered" } as const)
    : thread.isLocked
      ? ({ tone: "neutral", label: "Locked" } as const)
      : thread.isPinned
        ? ({ tone: "information", label: "Pinned" } as const)
        : undefined;
  return (
    <PostCard
      title={thread.title}
      mode={FORUM_MODE_LABELS[thread.mode]}
      author={`${thread.author.firstName} ${thread.author.lastName} · ${thread.category.name}`}
      time={"Last reply " + new Date(thread.lastReplyAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
      timeIso={thread.lastReplyAt}
      replies={thread._count.replies}
      status={status}
      href={`/forums/${thread.id}`}
    />
  );
}
