"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useT } from "@/shared/i18n";
import { cn } from "@/shared/utils/cn";

// Search and filters for a catalogue list (resources, recordings, articles). Document 2 section 10: "filters shown
// as removable chips with a Clear all; the filter state is kept when returning from a detail page". Everything
// lives in the URL, so Back, links and reloads keep it, and a chip is a link to the same list without that filter.
export interface CatalogSelect {
  param: string;
  label: string;
  allLabel: string;
  options: { value: string; label: string }[];
}

const control = "min-h-10 rounded-grove-control border border-control bg-surface px-3 py-2 text-sm [@media(pointer:coarse)]:min-h-11";

export function CatalogFilters({
  basePath,
  searchLabel,
  searchPlaceholder,
  selects,
  tags = [],
  tagLabel,
}: {
  basePath: string;
  searchLabel: string;
  searchPlaceholder: string;
  selects: CatalogSelect[];
  /** Tags to offer as toggle chips (articles). */
  tags?: string[];
  tagLabel?: string;
}) {
  const t = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlSearch = searchParams.get("search") ?? "";
  const [search, setSearch] = useState(urlSearch);
  const debounced = useDebouncedValue(search, 300);
  const tag = searchParams.get("tag") ?? "";
  const lastApplied = useRef(urlSearch);

  // Push the search to the URL only when the person typed something different from what the URL already has.
  useEffect(() => {
    if (debounced === lastApplied.current) return;
    lastApplied.current = debounced;
    const params = new URLSearchParams(searchParams.toString());
    if (debounced) params.set("search", debounced);
    else params.delete("search");
    params.delete("page");
    router.push(params.toString() ? `${basePath}?${params.toString()}` : basePath);
  }, [debounced]);

  const hrefWithout = (param: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete(param);
    params.delete("page");
    return params.toString() ? `${basePath}?${params.toString()}` : basePath;
  };
  function set(param: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(param, value);
    else params.delete(param);
    params.delete("page");
    router.push(params.toString() ? `${basePath}?${params.toString()}` : basePath);
  }

  const chips: { id: string; label: string; href: string }[] = [];
  if (urlSearch) chips.push({ id: "search", label: t("common.searchChip", { term: urlSearch }), href: hrefWithout("search") });
  for (const s of selects) {
    const value = searchParams.get(s.param);
    const option = value ? s.options.find((o) => o.value === value) : undefined;
    if (value) chips.push({ id: s.param, label: `${s.label}: ${option?.label ?? value}`, href: hrefWithout(s.param) });
  }
  if (tag) chips.push({ id: "tag", label: `${tagLabel ?? t("common.tag")}: #${tag}`, href: hrefWithout("tag") });

  return (
    <div className="flex flex-col gap-3">
      <div role="search" className="flex flex-col gap-3 rounded-grove-card border border-border bg-surface p-4 sm:flex-row sm:items-center">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          maxLength={100}
          placeholder={searchPlaceholder}
          aria-label={searchLabel}
          className={cn(control, "min-w-0 flex-1")}
        />
        {selects.map((s) => (
          <select key={s.param} aria-label={s.label} value={searchParams.get(s.param) ?? ""} onChange={(e) => set(s.param, e.target.value)} className={cn(control, "max-w-full sm:max-w-[16rem]")}>
            <option value="">{s.allLabel}</option>
            {s.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        ))}
      </div>

      {tags.length > 0 && (
        <ul aria-label={tagLabel ?? t("common.tag")} className="flex flex-wrap gap-2">
          {tags.map((name) => (
            <li key={name}>
              <button
                type="button"
                aria-pressed={tag === name}
                onClick={() => set("tag", tag === name ? "" : name)}
                className={cn(
                  "min-h-8 rounded-grove-pill border px-3 py-1 text-small focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus",
                  tag === name ? "border-primary bg-surface-subtle font-medium text-primary-text" : "border-control bg-surface text-text",
                )}
              >
                {tag === name && <span aria-hidden="true">✓ </span>}#{name}
              </button>
            </li>
          ))}
        </ul>
      )}

      {chips.length > 0 && (
        <ul aria-label={t("common.activeFilters")} className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <li key={chip.id}>
              <Link
                href={chip.href}
                aria-label={t("common.removeFilter", { filter: chip.label })}
                className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-grove-pill border border-control bg-surface-subtle px-3 py-1 text-small text-text hover:bg-surface focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus"
              >
                <span className="min-w-0 [overflow-wrap:anywhere]">{chip.label}</span>
                <X aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              </Link>
            </li>
          ))}
          <li>
            <Link href={basePath} className="inline-flex min-h-8 items-center rounded-grove-pill px-2 text-small font-medium text-primary-text underline underline-offset-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus">
              {t("common.clearAll")}
            </Link>
          </li>
        </ul>
      )}
    </div>
  );
}
