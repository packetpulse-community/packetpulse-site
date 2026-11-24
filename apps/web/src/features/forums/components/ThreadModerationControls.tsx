"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAuth } from "@/shared/auth/AuthProvider";
import { useT } from "@/shared/i18n";
import { Button } from "@/shared/ui/primitives/Button";
import { forumsClientApi } from "../api/forums.api";
import { ReasonDialog } from "./ReasonDialog";

type Action = "lock" | "pin" | "remove";

export function ThreadModerationControls({
  threadId,
  authorId,
  isLocked,
  isPinned,
}: {
  threadId: string;
  authorId: string;
  isLocked: boolean;
  isPinned: boolean;
}) {
  const router = useRouter();
  const t = useT();
  const auth = useAuth();
  const [action, setAction] = useState<Action | null>(null);
  const isSuperAdmin = auth?.roles.includes("super_admin") ?? false;
  const canModerate = isSuperAdmin || (auth?.permissions.includes("forums:moderate") ?? false);
  if (!canModerate) return null;
  const own = auth?.id === authorId;

  // Acting on someone else's thread needs a written reason (PRD-028); on your own thread it does not.
  async function run(a: Action, reason?: string) {
    if (a === "lock") await (isLocked ? forumsClientApi.unlockThread(threadId, reason) : forumsClientApi.lockThread(threadId, reason));
    if (a === "pin") await (isPinned ? forumsClientApi.unpinThread(threadId, reason) : forumsClientApi.pinThread(threadId, reason));
    if (a === "remove") {
      await forumsClientApi.deleteThread(threadId, reason);
      toast.success(t("forums.mod.removed"));
      router.push("/forums");
    } else {
      toast.success(t("common.saved"));
    }
    router.refresh();
  }
  const start = (a: Action) => {
    if (own && a !== "remove") run(a).catch((e) => toast.error(e instanceof Error ? e.message : t("forums.mod.failed")));
    else setAction(a);
  };

  const titles: Record<Action, string> = {
    lock: isLocked ? t("forums.mod.unlockTitle") : t("forums.mod.lockTitle"),
    pin: isPinned ? t("forums.mod.unpinTitle") : t("forums.mod.pinTitle"),
    remove: t("forums.mod.removeTitle"),
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="glass" size="sm" onClick={() => start("lock")}>
        {isLocked ? t("forums.mod.unlock") : t("forums.mod.lock")}
      </Button>
      <Button variant="glass" size="sm" onClick={() => start("pin")}>
        {isPinned ? t("forums.mod.unpin") : t("forums.mod.pin")}
      </Button>
      <Button variant="glass" size="sm" onClick={() => setAction("remove")}>
        {t("forums.mod.remove")}
      </Button>
      {action && (
        <ReasonDialog
          open
          onClose={() => setAction(null)}
          title={titles[action]}
          description={action === "remove" ? t("forums.mod.removeBody") : t("forums.mod.auditBody")}
          confirmLabel={action === "remove" ? t("forums.mod.remove") : t("common.confirm")}
          destructive={action === "remove"}
          onConfirm={(reason) => run(action, reason)}
        />
      )}
    </div>
  );
}
