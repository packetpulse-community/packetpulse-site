"use client";

import { useT } from "@/shared/i18n";
import { PostCard } from "./PostCard";
import type { BlogPostSummary } from "../api/blogs.api";

export function RelatedPosts({ posts }: { posts: BlogPostSummary[] }) {
  const t = useT();
  if (posts.length === 0) return null;

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{t("blogs.related")}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {posts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </div>
    </div>
  );
}
