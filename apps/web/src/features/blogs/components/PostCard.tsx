"use client";

import Link from "next/link";
import { Calendar, Clock, MessageSquare, ThumbsUp, User } from "lucide-react";
import { cardVariants } from "@/shared/ui/primitives/Card";
import { Badge } from "@/shared/ui/primitives/Badge";
import { useFormatters, useT } from "@/shared/i18n";
import { cn } from "@/shared/utils/cn";
import { estimateReadTime } from "@/shared/utils/readTime";
import type { BlogPostSummary } from "../api/blogs.api";

export function PostCard({ post }: { post: BlogPostSummary }) {
  const t = useT();
  const f = useFormatters();
  return (
    <Link href={`/blogs/${post.slug}`} className={cn(cardVariants({ variant: "glass" }), "flex flex-col overflow-hidden")}>
      {post.coverImageUrl && (
        <div className="h-48 w-full overflow-hidden">
          <img src={post.coverImageUrl} alt="" className="h-full w-full object-cover" />
        </div>
      )}
      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="glass">{post.category.name}</Badge>
          <span className="flex items-center gap-1 text-xs text-text-secondary tabular-nums">
            <Clock aria-hidden="true" className="h-3 w-3" />
            {t("blogs.readTime", { minutes: f.number(estimateReadTime(post.content)) })}
          </span>
        </div>
        <h2 className="line-clamp-2 text-card-title [overflow-wrap:anywhere]">{post.title}</h2>
        <p className="line-clamp-3 text-sm text-text-secondary">{post.content}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-secondary">
          <span className="flex min-w-0 items-center gap-1">
            <User aria-hidden="true" className="h-3 w-3 shrink-0" />
            <span className="truncate">
              {post.author.firstName} {post.author.lastName}
            </span>
          </span>
          <span className="flex items-center gap-1">
            <Calendar aria-hidden="true" className="h-3 w-3" />
            <time dateTime={post.postedAt}>{f.date(post.postedAt)}</time>
          </span>
        </div>
        <div className="flex items-center gap-3 border-t border-border pt-2 text-xs text-text-secondary tabular-nums">
          <span className="flex items-center gap-1">
            <ThumbsUp aria-hidden="true" className="h-3 w-3" />
            <span className="sr-only">{t("blogs.likes", { count: f.number(post._count.likes) })}</span>
            <span aria-hidden="true">{f.compact(post._count.likes)}</span>
          </span>
          <span className="flex items-center gap-1">
            <MessageSquare aria-hidden="true" className="h-3 w-3" />
            <span className="sr-only">{t("blogs.comments", { count: f.number(post._count.comments) })}</span>
            <span aria-hidden="true">{f.compact(post._count.comments)}</span>
          </span>
        </div>
      </div>
    </Link>
  );
}
