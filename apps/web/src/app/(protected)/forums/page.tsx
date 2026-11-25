import { cookies } from "next/headers";
import Link from "next/link";
import { MessageSquare, Search } from "lucide-react";
import { FORUM_THREAD_MODES } from "@packetpulse/types";
import { forumsServerApi, type ForumThreadSummary } from "@/features/forums/api/forums.api";
import type { Paginated } from "@/features/blogs/api/blogs.api";
import { ThreadCard } from "@/features/forums/components/ThreadCard";
import { FORUM_PAGE_SIZE, forumApiQuery, forumListHref, parseForumFilters } from "@/features/forums/lib/forum-list";
import { getLocale, getT } from "@/shared/i18n/server";
import { formatNumber } from "@/shared/i18n/format";
import { PageHeader } from "@/shared/components/PageHeader";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { EmptyState } from "@/shared/ui/primitives/EmptyState";
import { ErrorState } from "@/shared/ui/primitives/ErrorState";
import { FilterChipLinks } from "@/shared/ui/lists/FilterChipLinks";
import { PageLinks } from "@/shared/ui/lists/PageLinks";
import { cn } from "@/shared/utils/cn";

export async function generateMetadata() {
  return { title: (await getT())("forums.title") };
}

// SCR-010 Community (Document 3): "Search, filter by mode, ask, request a mentor". Mentor requests are M4
// and are not built here. States (DES-001): loading is the shell's skeleton, empty (first use, and zero
// results after a search), error with a retry link that keeps the filters, and the list itself.
// DES-008: the one primary action is "Ask a question" in the header; on a first-use empty list the empty
// state carries it instead, so there is never more than one.
export default async function ForumsPage({ searchParams }: { searchParams: Promise<{ mode?: string; q?: string; page?: string }> }) {
  const t = await getT();
  const locale = await getLocale();
  const filters = parseForumFilters(await searchParams);
  const cookieHeader = (await cookies()).toString();

  let result: Paginated<ForumThreadSummary> | null = null;
  try {
    result = await forumsServerApi.listThreads(cookieHeader, forumApiQuery(filters));
  } catch {
    result = null;
  }

  const hasFilters = Boolean(filters.mode || filters.q);
  const chips = [
    ...(filters.mode ? [{ id: "mode", label: t("forums.filter.type", { type: t(`forums.mode.${filters.mode}`) }), removeHref: forumListHref({ q: filters.q }) }] : []),
    ...(filters.q ? [{ id: "q", label: t("forums.filter.search", { term: filters.q }), removeHref: forumListHref({ mode: filters.mode }) }] : []),
  ];
  const total = result?.total ?? 0;
  const firstUse = result !== null && total === 0 && !hasFilters;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={MessageSquare}
        title={t("forums.title")}
        description={t("forums.description")}
        action={
          firstUse ? undefined : (
            <Link href="/forums/new" className={buttonVariants({ variant: "gradient" })}>
              {t("forums.ask")}
            </Link>
          )
        }
      />

      <div className="flex flex-col gap-4">
        <form action="/forums" method="get" role="search" className="flex flex-col gap-2 sm:flex-row">
          {filters.mode && <input type="hidden" name="mode" value={filters.mode} />}
          <label htmlFor="forum-search" className="sr-only">
            {t("forums.search.label")}
          </label>
          <div className="relative min-w-0 flex-1">
            <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
            <input
              id="forum-search"
              name="q"
              type="search"
              maxLength={100}
              defaultValue={filters.q}
              placeholder={t("forums.search.placeholder")}
              className="min-h-10 w-full rounded-grove-control border border-control bg-surface ps-9 pe-3 text-body [@media(pointer:coarse)]:min-h-11"
            />
          </div>
          <button type="submit" className={cn(buttonVariants({ variant: "outline" }), "sm:w-auto")}>
            {t("forums.search.submit")}
          </button>
        </form>

        <nav aria-label={t("forums.filter.byType")} className="flex flex-wrap items-center gap-2">
          {[undefined, ...FORUM_THREAD_MODES].map((m) => (
            <Link
              key={m ?? "all"}
              href={forumListHref({ mode: m, q: filters.q })}
              aria-current={m === filters.mode ? "page" : undefined}
              className={cn(buttonVariants({ variant: m === filters.mode ? "default" : "outline", size: "sm" }))}
            >
              {m ? t(`forums.mode.${m}`) : t("forums.filter.all")}
            </Link>
          ))}
          <Link href="/forums/guidelines" className="ms-auto text-small text-primary-text underline underline-offset-4">
            {t("forums.guidelines.link")}
          </Link>
        </nav>

        <FilterChipLinks
          chips={chips}
          clearHref="/forums"
          clearLabel={t("common.clearAll")}
          removeLabel={(label) => t("common.removeFilter", { filter: label })}
          groupLabel={t("common.activeFilters")}
        />
      </div>

      <section aria-labelledby="forum-list-title" className="flex flex-col gap-3">
        <h2 id="forum-list-title" className="sr-only">
          {t("forums.list.heading")}
        </h2>
        {result === null ? (
          <ErrorState
            title={t("forums.error.title")}
            description={t("forums.error.body")}
            retry={{ label: t("common.tryAgain"), href: forumListHref(filters) }}
          />
        ) : result.data.length === 0 ? (
          hasFilters ? (
            <EmptyState
              title={filters.q ? t("forums.empty.search.title", { term: filters.q }) : t("forums.empty.mode.title", { type: t(`forums.mode.${filters.mode!}`) })}
              description={t("forums.empty.search.body")}
              action={{ label: t("common.clearFilters"), href: "/forums" }}
            />
          ) : (
            <EmptyState title={t("forums.empty.title")} description={t("forums.empty.body")} action={{ label: t("forums.ask"), href: "/forums/new" }} />
          )
        ) : (
          <>
            {result.data.map((thread) => (
              <ThreadCard key={thread.id} thread={thread} />
            ))}
            <PageLinks
              navLabel={t("common.pagination")}
              summary={t("common.showing", {
                from: formatNumber((result.page - 1) * FORUM_PAGE_SIZE + 1, locale),
                to: formatNumber((result.page - 1) * FORUM_PAGE_SIZE + result.data.length, locale),
                total: formatNumber(result.total, locale),
              })}
              prevLabel={t("common.previous")}
              nextLabel={t("common.next")}
              prevHref={result.page > 1 ? forumListHref({ ...filters, page: result.page - 1 }) : undefined}
              nextHref={result.page < result.totalPages ? forumListHref({ ...filters, page: result.page + 1 }) : undefined}
            />
          </>
        )}
      </section>
    </div>
  );
}
