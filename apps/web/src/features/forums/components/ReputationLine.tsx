"use client";

import type { ForumReputation } from "@packetpulse/types";
import { useT } from "@/shared/i18n";

// Reputation is text plus a number, never colour alone (Document 2 colour rule). The level word
// carries the meaning; the number is the evidence.
export function ReputationLine({ reputation, className }: { reputation?: ForumReputation; className?: string }) {
  const t = useT();
  if (!reputation) return null;
  return (
    <span className={className} data-testid="reputation">
      {t("forums.rep.line", { points: reputation.points, level: t(`forums.rep.level.${reputation.level}`) })}
      {reputation.acceptedAnswers > 0 && ` · ${t(reputation.acceptedAnswers === 1 ? "forums.rep.accepted.one" : "forums.rep.accepted.many", { count: reputation.acceptedAnswers })}`}
    </span>
  );
}
