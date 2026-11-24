"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { cn } from "@/shared/utils/cn";
import { buttonVariants, Button } from "@/shared/ui/primitives/Button";
import { useAuth } from "@/shared/auth/AuthProvider";
import { useFormatters, useT } from "@/shared/i18n";
import { useLeaveGuard } from "@/shared/hooks/useLeaveGuard";
import { blogsClientApi } from "../api/blogs.api";
import type { BlogComment } from "../api/blogs.api";

export function CommentSection({ postId, initialComments }: { postId: string; initialComments: BlogComment[] }) {
  const t = useT();
  const f = useFormatters();
  const user = useAuth();
  const [content, setContent] = useState("");
  const router = useRouter();
  const queryClient = useQueryClient();
  const [failed, setFailed] = useState(false);
  useLeaveGuard(content.trim() !== "", t("blogs.comment.leaveWarning"));

  const mutation = useMutation({
    mutationFn: () => blogsClientApi.addComment(postId, { content }),
    onError: () => setFailed(true),
    onSuccess: () => {
      setFailed(false);
      setContent("");
      // Server Component data isn't in the React Query cache — re-fetch the RSC
      // payload so the new comment appears without a full reload.
      router.refresh();
      queryClient.invalidateQueries({ queryKey: ["blog-post", postId] });
    },
  });

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{t("blogs.comments.heading", { count: f.number(initialComments.length) })}</h2>

      {user ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (content.trim()) mutation.mutate();
          }}
          className="flex flex-col gap-2 rounded-grove-card border border-border bg-surface p-3"
        >
          <div className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="comment-input" className="sr-only">
              {t("blogs.comment.label")}
            </label>
            <input
              id="comment-input"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t("blogs.comment.placeholder")}
              className="min-h-10 flex-1 rounded-grove-control border border-control bg-surface px-3 py-2"
            />
            <button type="submit" disabled={mutation.isPending} className={cn(buttonVariants({ variant: "outline" }))}>
              {mutation.isPending ? t("common.sending") : t("blogs.comment.post")}
            </button>
          </div>
          {failed && (
            <p role="alert" className="text-sm text-danger">
              ⚠ {t("blogs.comment.failed")}
            </p>
          )}
        </form>
      ) : (
        <div className="rounded-grove-card border border-border bg-surface flex items-center justify-between gap-2 p-3">
          <p className="text-sm text-muted-foreground">{t("blogs.comment.loginPrompt")}</p>
          <Button variant="glass" size="sm" onClick={() => router.push("/login")}>
            {t("common.signIn")}
          </Button>
        </div>
      )}

      {initialComments.length === 0 && <p className="text-small text-text-secondary">{t("blogs.comments.none")}</p>}
      <ul className="flex flex-col gap-3">
        {initialComments.map((comment) => (
          <li key={comment.id} className="rounded-grove-control border border-border bg-surface p-3">
            <p className="text-sm">{comment.content}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {comment.user.firstName} {comment.user.lastName}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
