"use client";

import Link from "next/link";
import { Download, ThumbsUp } from "lucide-react";
import { cardVariants } from "@/shared/ui/primitives/Card";
import { Badge } from "@/shared/ui/primitives/Badge";
import { useFormatters, useT } from "@/shared/i18n";
import { cn } from "@/shared/utils/cn";
import type { ResourceSummary } from "../api/resources.api";

// One main link; titles stop at 2 lines (Document 2 section 11.3); counts use the shared formatter (1.2k, full value on hover).
export function ResourceCard({ resource }: { resource: ResourceSummary }) {
  const t = useT();
  const f = useFormatters();
  return (
    <Link href={`/resources/${resource.id}`} className={cn(cardVariants({ variant: "glass" }), "flex flex-col overflow-hidden")}>
      {resource.thumbnailUrl && (
        <div className="h-40 w-full overflow-hidden">
          <img src={resource.thumbnailUrl} alt="" className="h-full w-full object-cover" />
        </div>
      )}
      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="line-clamp-2 text-card-title [overflow-wrap:anywhere]">{resource.title}</h2>
          {resource.premium && <Badge variant="glass">{t("resources.premium")}</Badge>}
        </div>
        <p className="line-clamp-2 text-sm text-text-secondary">{resource.description}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="glass">{t.dynamic(`resources.type.${resource.resourceType}`, resource.resourceType)}</Badge>
          <Badge variant="glass">{resource.category.name}</Badge>
          {!resource.isApproved && <span className="text-xs text-danger">⚠ {t("resources.pending")}</span>}
        </div>
        <div className="flex items-center gap-3 border-t border-border pt-2 text-xs text-text-secondary tabular-nums">
          <span className="flex items-center gap-1" title={f.number(resource.downloads)}>
            <Download aria-hidden="true" className="h-3 w-3" />
            <span className="sr-only">{t("resources.downloads", { count: f.number(resource.downloads) })}</span>
            <span aria-hidden="true">{f.compact(resource.downloads)}</span>
          </span>
          <span className="flex items-center gap-1" title={f.number(resource._count.likes)}>
            <ThumbsUp aria-hidden="true" className="h-3 w-3" />
            <span className="sr-only">{t("resources.likes", { count: f.number(resource._count.likes) })}</span>
            <span aria-hidden="true">{f.compact(resource._count.likes)}</span>
          </span>
        </div>
      </div>
    </Link>
  );
}
