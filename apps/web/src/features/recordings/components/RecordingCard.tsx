"use client";

import Link from "next/link";
import { Eye, Users2, PlayCircle } from "lucide-react";
import { cardVariants } from "@/shared/ui/primitives/Card";
import { Badge } from "@/shared/ui/primitives/Badge";
import { useFormatters, useT } from "@/shared/i18n";
import { cn } from "@/shared/utils/cn";
import type { RecordingSummary } from "../api/recordings.api";

export function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function RecordingCard({ recording }: { recording: RecordingSummary }) {
  const t = useT();
  const f = useFormatters();
  return (
    <Link href={`/recordings/${recording.id}`} className={cn(cardVariants({ variant: "glass" }), "flex flex-col overflow-hidden")}>
      <div className="relative h-40 w-full overflow-hidden bg-surface-subtle">
        {recording.thumbnailUrl ? (
          <img src={recording.thumbnailUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-surface-subtle">
            <PlayCircle aria-hidden="true" className="h-10 w-10 text-primary-text" />
          </div>
        )}
        <span className="absolute bottom-2 end-2 rounded-grove-tag bg-surface/90 px-1.5 py-0.5 text-xs tabular-nums text-text">
          <span className="sr-only">{t("recordings.duration")} </span>
          {formatDuration(recording.durationSeconds)}
        </span>
      </div>
      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="line-clamp-2 text-card-title [overflow-wrap:anywhere]">{recording.title}</h2>
          {recording.premium && <Badge variant="glass">{t("resources.premium")}</Badge>}
        </div>
        <p className="line-clamp-2 text-sm text-text-secondary">{recording.description}</p>
        <div className="flex items-center justify-between gap-2 text-xs text-text-secondary">
          <span className="min-w-0 truncate">
            {recording.instructor.firstName} {recording.instructor.lastName}
          </span>
          <div className="flex shrink-0 items-center gap-3 tabular-nums">
            <span className="flex items-center gap-1" title={f.number(recording.views)}>
              <Eye aria-hidden="true" className="h-3 w-3" />
              <span className="sr-only">{t("recordings.views", { count: f.number(recording.views) })}</span>
              <span aria-hidden="true">{f.compact(recording.views)}</span>
            </span>
            <span className="flex items-center gap-1" title={f.number(recording._count.participants)}>
              <Users2 aria-hidden="true" className="h-3 w-3" />
              <span className="sr-only">{t("recordings.participants", { count: f.number(recording._count.participants) })}</span>
              <span aria-hidden="true">{f.compact(recording._count.participants)}</span>
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
