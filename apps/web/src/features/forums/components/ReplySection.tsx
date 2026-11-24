"use client";

import { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAuth } from "@/shared/auth/AuthProvider";
import { cn } from "@/shared/utils/cn";
import { Button, buttonVariants } from "@/shared/ui/primitives/Button";
import { Badge } from "@/shared/ui/primitives/Badge";
import { useFormatters, useT } from "@/shared/i18n";
import { useLeaveGuard } from "@/shared/hooks/useLeaveGuard";
import { useFeatureFlag } from "@/features/feature-flags/hooks/useFeatureFlags";
import { forumErrorMessage, forumsClientApi } from "../api/forums.api";
import type { ForumReply } from "../api/forums.api";
import { GUIDELINES_STATUS_KEY } from "./NewThreadForm";
import { ReasonDialog } from "./ReasonDialog";
import { ReportDialog } from "./ReportDialog";
import { ReputationLine } from "./ReputationLine";

function ReplyLikeButton({ replyId, initialCount, disabled, ownReply }: { replyId: string; initialCount: number; disabled: boolean; ownReply: boolean }) {
  const t = useT();
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(initialCount);
  const mutation = useMutation({
    mutationFn: () => forumsClientApi.toggleReplyLike(replyId),
    onSuccess: (res) => {
      setLiked(res.liked);
      setCount((c) => c + (res.liked ? 1 : -1));
    },
    onError: (err) => toast.error(forumErrorMessage(err, t("forums.reply.voteFailed"))),
  });
  return (
    <Button
      variant="glass"
      size="sm"
      onClick={() => mutation.mutate()}
      disabled={mutation.isPending || disabled}
      aria-pressed={liked}
      aria-label={t(liked ? "forums.reply.unvoteAria" : "forums.reply.voteAria", { count })}
      title={disabled ? t(ownReply ? "forums.reply.ownVote" : "forums.reply.signInVote") : undefined}
    >
      {liked ? "♥ " : "♡ "}{t("forums.reply.useful")} {count}
    </Button>
  );
}

function ReplyItem({
  threadId,
  reply,
  isOwner,
  canAccept,
  isModerator,
  signedIn,
}: {
  threadId: string;
  reply: ForumReply;
  isOwner: boolean;
  canAccept: boolean;
  isModerator: boolean;
  signedIn: boolean;
}) {
  const router = useRouter();
  const t = useT();
  const [dialog, setDialog] = useState<null | "report" | "remove" | "accept">(null);

  const acceptMutation = useMutation({
    mutationFn: async (reason?: string) => {
      if (reply.isAccepted) await forumsClientApi.unacceptAnswer(threadId, reason);
      else await forumsClientApi.acceptAnswer(threadId, reply.id, reason);
    },
    onSuccess: () => {
      toast.success(reply.isAccepted ? t("forums.reply.unaccepted") : t("forums.reply.accepted"));
      router.refresh();
    },
    onError: (err) => toast.error(forumErrorMessage(err, t("forums.reply.acceptFailed"))),
  });
  const deleteMutation = useMutation({
    mutationFn: () => forumsClientApi.deleteReply(threadId, reply.id),
    onSuccess: () => {
      toast.success(t("forums.reply.deleted"));
      router.refresh();
    },
    onError: (err) => toast.error(forumErrorMessage(err, t("forums.reply.deleteFailed"))),
  });

  if (reply.removed) {
    return (
      <li className="border border-border bg-surface-subtle rounded-grove-card p-3 text-sm text-muted-foreground">
        ⊘ {t("forums.reply.removedByMod")}
      </li>
    );
  }

  return (
    <li className={cn("border bg-surface rounded-grove-card p-3", reply.isAccepted ? "border-success" : "border-border")} aria-label={reply.isAccepted ? t("forums.reply.acceptedAnswer") : undefined}>
      {reply.isAccepted && <Badge variant="success">✓ {t("forums.reply.acceptedAnswer")}</Badge>}
      <p className="mt-1 whitespace-pre-wrap text-sm">{reply.content}</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <p className="text-xs text-muted-foreground">
          {reply.author.firstName} {reply.author.lastName} · <ReputationLine reputation={reply.author.reputation} />
        </p>
        <ReplyLikeButton replyId={reply.id} initialCount={reply._count.likes} disabled={isOwner || !signedIn} ownReply={isOwner} />
        {canAccept && (
          <Button variant="glass" size="sm" disabled={acceptMutation.isPending} onClick={() => (isModerator && !isOwner ? setDialog("accept") : acceptMutation.mutate(undefined))}>
            {reply.isAccepted ? t("forums.reply.removeAccepted") : t("forums.reply.accept")}
          </Button>
        )}
        {signedIn && !isOwner && (
          <Button variant="glass" size="sm" onClick={() => setDialog("report")}>
            {t("forums.report.button")}
          </Button>
        )}
        {isOwner && (
          <Button variant="glass" size="sm" onClick={() => deleteMutation.mutate()} disabled={deleteMutation.isPending}>
            {t("forums.reply.delete")}
          </Button>
        )}
        {isModerator && !isOwner && (
          <Button variant="glass" size="sm" onClick={() => setDialog("remove")}>
            {t("forums.mod.remove")}
          </Button>
        )}
      </div>
      <ReportDialog open={dialog === "report"} onClose={() => setDialog(null)} what="reply" onSubmit={(dto) => forumsClientApi.reportReply(reply.id, dto)} />
      <ReasonDialog
        open={dialog === "remove"}
        onClose={() => setDialog(null)}
        title={t("forums.reply.removeTitle")}
        description={t("forums.reply.removeBody")}
        confirmLabel={t("forums.mod.remove")}
        destructive
        onConfirm={async (reason) => {
          await forumsClientApi.deleteReply(threadId, reply.id, reason);
          toast.success(t("forums.reply.removedToast"));
          router.refresh();
        }}
      />
      <ReasonDialog
        open={dialog === "accept"}
        onClose={() => setDialog(null)}
        title={reply.isAccepted ? t("forums.reply.modUnacceptTitle") : t("forums.reply.modAcceptTitle")}
        description={t("forums.reply.modAcceptBody")}
        confirmLabel={t("common.confirm")}
        onConfirm={async (reason) => {
          await acceptMutation.mutateAsync(reason);
        }}
      />
    </li>
  );
}

export function ReplySection({
  threadId,
  threadAuthorId,
  replies,
  isLocked,
}: {
  threadId: string;
  threadAuthorId: string;
  replies: ForumReply[];
  isLocked: boolean;
}) {
  const id = useId();
  const t = useT();
  const f = useFormatters();
  const [content, setContent] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const qc = useQueryClient();
  const auth = useAuth();
  const { enabled: postingOn } = useFeatureFlag("forums.posting");
  const isSuperAdmin = auth?.roles.includes("super_admin") ?? false;
  const isModerator = isSuperAdmin || (auth?.permissions.includes("forums:moderate") ?? false);
  const guidelines = useQuery({ queryKey: GUIDELINES_STATUS_KEY, queryFn: forumsClientApi.guidelinesStatus, staleTime: 60_000, enabled: !!auth });
  const mustAccept = guidelines.data ? guidelines.data.mustAccept : false;

  // An unsent answer is kept on screen when posting fails (Document 2 section 12) and warns before the member leaves.
  const { skipNextGuard } = useLeaveGuard(content.trim() !== "", t("forums.reply.leaveWarning"));

  const mutation = useMutation({
    mutationFn: async () => {
      if (mustAccept) {
        await forumsClientApi.acceptGuidelines();
        qc.invalidateQueries({ queryKey: GUIDELINES_STATUS_KEY });
      }
      return forumsClientApi.addReply(threadId, content.trim());
    },
    onSuccess: () => {
      skipNextGuard();
      setContent("");
      setError(null);
      router.refresh();
    },
    onError: (err) => setError(forumErrorMessage(err, t("forums.reply.postFailed"))),
  });

  const visible = replies.filter((r) => !r.removed).length;
  const canAcceptAny = !!auth && (auth.id === threadAuthorId || isModerator);

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{t("forums.reply.heading", { count: f.number(visible) })}</h2>

      {isLocked ? (
        <p className="text-sm text-muted-foreground">🔒 {t("forums.reply.locked")}</p>
      ) : !postingOn ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("forums.reply.postingOff")}
        </p>
      ) : (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!content.trim()) {
              setError(t("forums.reply.err.empty"));
              return;
            }
            if (mustAccept && !agreed) {
              setError(t("forums.new.err.guidelines"));
              return;
            }
            setError(null);
            mutation.mutate();
          }}
          className="border border-border bg-surface flex flex-col gap-2 rounded-grove-card p-3"
        >
          <label htmlFor={`${id}-reply`} className="text-sm font-medium">
            {t("forums.reply.label")}
          </label>
          <textarea
            id={`${id}-reply`}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={3}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className="rounded-grove-control border border-input bg-background px-3 py-2"
          />
          {mustAccept && (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1" />
              <span>
                {t("forums.new.accept.before")}{" "}
                <Link href="/forums/guidelines" target="_blank" rel="noopener" className="underline">
                  {t("forums.new.accept.link")}
                </Link>
                .
              </span>
            </label>
          )}
          <p className="text-xs text-muted-foreground">
            {t("forums.guidelines.never")}{" "}
            <Link href="/forums/guidelines" className="underline">
              {t("forums.guidelines.link")}
            </Link>
          </p>
          {error && (
            <p id={`${id}-error`} role="alert" className="text-sm text-danger">
              ⚠ {error}
            </p>
          )}
          <button type="submit" disabled={mutation.isPending} className={cn(buttonVariants({ variant: "gradient" }), "w-fit")}>
            {mutation.isPending ? t("forums.new.posting") : t("forums.reply.submit")}
          </button>
        </form>
      )}

      {visible === 0 && replies.length === 0 && (
        <p className="rounded-grove-card border border-border bg-surface p-4 text-small text-text-secondary">{t("forums.reply.none")}</p>
      )}
      <ul className="flex flex-col gap-3">
        {replies.map((reply) => (
          <ReplyItem
            key={reply.id}
            threadId={threadId}
            reply={reply}
            isOwner={reply.author.id === auth?.id}
            canAccept={canAcceptAny && !reply.removed}
            isModerator={isModerator}
            signedIn={!!auth}
          />
        ))}
      </ul>
    </div>
  );
}
