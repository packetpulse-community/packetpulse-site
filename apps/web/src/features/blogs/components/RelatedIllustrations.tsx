"use client";

import { useT } from "@/shared/i18n";
import type { BlogImage } from "../api/blogs.api";

export function RelatedIllustrations({ images }: { images: BlogImage[] }) {
  const t = useT();
  if (images.length === 0) return null;

  const sorted = [...images].sort((a, b) => a.position - b.position);

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{t("blogs.illustrations")}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {sorted.map((image, index) => (
          <a
            key={image.id}
            href={image.url}
            target="_blank"
            rel="noreferrer"
            className="rounded-grove-card border border-border bg-surface group flex flex-col overflow-hidden transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <div className="relative">
              <img src={image.url} alt={t("blogs.figure", { number: index + 1 })} className="h-48 w-full object-cover" />
              <div className="absolute inset-0 flex items-center justify-center bg-transparent text-sm text-grove-on-brand opacity-0 transition group-hover:bg-grove-scrim group-hover:opacity-100">
                {t("blogs.enlarge")}
              </div>
            </div>
            <p className="p-2 text-xs text-muted-foreground">{t("blogs.figure", { number: index + 1 })}</p>
          </a>
        ))}
      </div>
    </div>
  );
}
