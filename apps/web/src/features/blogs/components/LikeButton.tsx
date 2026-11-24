"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/shared/ui/primitives/Button";
import { useAuth } from "@/shared/auth/AuthProvider";
import { useT } from "@/shared/i18n";
import { blogsClientApi } from "../api/blogs.api";

export function LikeButton({ postId, initialCount }: { postId: string; initialCount: number }) {
  const t = useT();
  const user = useAuth();
  const router = useRouter();
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(initialCount);

  const mutation = useMutation({
    mutationFn: () => blogsClientApi.toggleLike(postId),
    onSuccess: (res) => {
      setLiked(res.liked);
      setCount((c) => c + (res.liked ? 1 : -1));
    },
  });

  if (!user) {
    return (
      <Button variant="glass" size="sm" onClick={() => router.push("/login")}>
        ♡ {count} · {t("blogs.like.login")}
      </Button>
    );
  }

  return (
    <Button variant="glass" size="sm" onClick={() => mutation.mutate()} disabled={mutation.isPending} aria-pressed={liked} aria-label={t(liked ? "resources.unlike" : "resources.like", { count })}>
      {liked ? "♥" : "♡"} {count}
    </Button>
  );
}
