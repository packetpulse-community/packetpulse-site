"use client";

import { MessageSquare, ThumbsUp } from "lucide-react";
import { useT } from "@/shared/i18n";
import { StatusChip, type StatusTone } from "@/shared/ui/primitives/StatusChip";
import { CardActions, CardFrame, CardHeading, CardLink, CardMeta, Chip } from "./CardFrame";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { cn } from "@/shared/utils/cn";

// Post (question) card (Document 2 section 8): title, mode chip, author and time, replies and useful
// count, status; action: Open. The status chip carries text and a glyph (DEC-007).
export interface PostCardProps {
  title: string;
  /** Question mode, for example "Troubleshooting". */
  mode: string;
  author: string;
  /** Human time, for example "2 days ago"; `timeIso` gives the machine value. */
  time: string;
  timeIso?: string;
  replies: number;
  useful?: number;
  status?: { tone: StatusTone; label: string };
  href: string;
  headingLevel?: "h2" | "h3" | "h4";
  className?: string;
}

export function PostCard({ title, mode, author, time, timeIso, replies, useful, status, href, headingLevel, className }: PostCardProps) {
  const t = useT();
  return (
    <CardFrame interactive className={className}>
      <CardHeading as={headingLevel}>
        <CardLink href={href}>{title}</CardLink>
      </CardHeading>
      <div className="flex flex-wrap items-center gap-2">
        <Chip>{mode}</Chip>
        {status && <StatusChip tone={status.tone}>{status.label}</StatusChip>}
      </div>
      <CardMeta>
        {author} · <time dateTime={timeIso}>{time}</time>
      </CardMeta>
      <CardMeta className="flex flex-wrap items-center gap-4 tabular-nums">
        <span className="inline-flex items-center gap-1">
          <MessageSquare aria-hidden="true" className="h-4 w-4" />
          {t(replies === 1 ? "ui.post.reply" : "ui.post.replies", { count: replies })}
        </span>
        {useful !== undefined && (
          <span className="inline-flex items-center gap-1">
            <ThumbsUp aria-hidden="true" className="h-4 w-4" />
            {t("ui.post.useful", { count: useful })}
          </span>
        )}
      </CardMeta>
      <CardActions>
        <span aria-hidden="true" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-events-none")}>
          {t("ui.open")}
        </span>
      </CardActions>
    </CardFrame>
  );
}
