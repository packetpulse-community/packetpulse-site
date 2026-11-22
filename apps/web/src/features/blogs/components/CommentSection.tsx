"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { cn } from "@/shared/utils/cn";
import { buttonVariants, Button } from "@/shared/ui/primitives/Button";
import { useAuth } from "@/shared/auth/AuthProvider";
import { blogsClientApi } from "../api/blogs.api";
import type { BlogComment } from "../api/blogs.api";

export function CommentSection({ postId, initialComments }: { postId: string; initialComments: BlogComment[] }) {
  const user = useAuth();
  const [content, setContent] = useState("");
  const router = useRouter();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => blogsClientApi.addComment(postId, { content }),
    onSuccess: () => {
      setContent("");
      // Server Component data isn't in the React Query cache — re-fetch the RSC
      // payload so the new comment appears without a full reload.
      router.refresh();
      queryClient.invalidateQueries({ queryKey: ["blog-post", postId] });
    },
  });

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Comments ({initialComments.length})</h2>

      {user ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (content.trim()) mutation.mutate();
          }}
          className="rounded-grove-card border border-border bg-surface flex gap-2 p-3"
        >
          <input
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Add a comment…"
            className="flex-1 rounded-grove-control border border-input bg-background px-3 py-2"
          />
          <button type="submit" disabled={mutation.isPending} className={cn(buttonVariants({ variant: "gradient" }))}>
            Post
          </button>
        </form>
      ) : (
        <div className="rounded-grove-card border border-border bg-surface flex items-center justify-between gap-2 p-3">
          <p className="text-sm text-muted-foreground">Log in to join the discussion.</p>
          <Button variant="glass" size="sm" onClick={() => router.push("/login")}>
            Log in
          </Button>
        </div>
      )}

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
