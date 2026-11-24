"use client";

import { Check, Circle } from "lucide-react";
import type { ProfileSummary } from "@packetpulse/types";
import { useFormatters, useT } from "@/shared/i18n";
import { CardFrame, CardHeading, CardMeta } from "@/shared/ui/cards/CardFrame";
import { StatusChip } from "@/shared/ui/primitives/StatusChip";

// PRD-008: "Profile completeness and recruiter readiness are shown separately; readiness is never a
// hiring guarantee". Two cards, two meanings: completeness is how much of the profile is filled in;
// readiness is a short checklist for recruiters. Neither colour nor position carries the status alone:
// every item says "Done" or "Not yet" in words. Item names come from the catalogue, with the server's text as fallback.
export function CompletenessCard({ summary }: { summary: ProfileSummary }) {
  const t = useT();
  const f = useFormatters();
  const { percent, done, total, items } = summary.completeness;
  return (
    <CardFrame as="section" aria-labelledby="completeness-title" className="gap-4">
      <div>
        <CardHeading id="completeness-title">{t("profile.completeness.title")}</CardHeading>
        <CardMeta>{t("profile.completeness.description", { done: f.number(done), total: f.number(total) })}</CardMeta>
      </div>
      <div>
        <p className="font-mono text-metric tabular-nums" data-testid="completeness-percent">
          {t("profile.completeness.percent", { percent: f.number(percent) })}
        </p>
        <div
          role="progressbar"
          aria-label={t("profile.completeness.title")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="mt-2 h-2 w-full overflow-hidden rounded-grove-pill bg-grove-subtle"
        >
          <div className="module-progress h-full" style={{ width: `${percent}%` }} />
        </div>
      </div>
      <ul className="grid gap-1 text-sm sm:grid-cols-2">
        {items.map((item) => (
          <li key={item.key} className="flex items-start gap-2">
            {item.done ? <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-state-success" /> : <Circle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-text-secondary" />}
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {t.dynamic(`profile.item.${item.key}`, item.label)}
              {!item.required && <span className="text-text-secondary"> ({t("details.optional")})</span>}
              <span className="sr-only">: {item.done ? t("profile.done") : t("profile.notYet")}</span>
            </span>
          </li>
        ))}
      </ul>
    </CardFrame>
  );
}

export function ReadinessCard({ summary }: { summary: ProfileSummary }) {
  const t = useT();
  const { ready, criteria } = summary.readiness;
  return (
    <CardFrame as="section" aria-labelledby="readiness-title" className="gap-4">
      <div>
        <CardHeading id="readiness-title">{t("profile.readiness.title")}</CardHeading>
        <CardMeta>{t("profile.readiness.description")}</CardMeta>
      </div>
      <div>
        <StatusChip tone={ready ? "success" : "warning"}>{ready ? t("profile.readiness.ready") : t("profile.readiness.notReady")}</StatusChip>
      </div>
      <ul className="flex flex-col gap-1 text-sm">
        {criteria.map((c) => (
          <li key={c.key} className="flex items-start gap-2">
            {c.done ? <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-state-success" /> : <Circle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-text-secondary" />}
            <span>
              {t.dynamic(`profile.criterion.${c.key}`, c.label)}
              <span className="text-text-secondary">: {c.done ? t("profile.done") : t("profile.notYet")}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="text-sm font-medium">{t("profile.readiness.disclaimer")}</p>
      <p className="text-xs text-text-secondary">{t("profile.readiness.note")}</p>
    </CardFrame>
  );
}
