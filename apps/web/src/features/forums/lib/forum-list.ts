import { FORUM_THREAD_MODES, type ForumThreadMode } from "@packetpulse/types";

// The community list keeps its filters in the URL (Document 2 section 10: "the filter state is kept when
// returning from a detail page"). This file reads them safely and builds the links that change them.

export const FORUM_PAGE_SIZE = 10;
const MAX_SEARCH = 100;

export interface ForumListFilters {
  mode?: ForumThreadMode;
  q?: string;
  page: number;
}

export function parseForumFilters(raw: { mode?: string; q?: string; page?: string }): ForumListFilters {
  const q = (raw.q ?? "").trim().slice(0, MAX_SEARCH);
  const page = Number.parseInt(raw.page ?? "1", 10);
  return {
    mode: FORUM_THREAD_MODES.find((m) => m === raw.mode),
    q: q || undefined,
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 10_000) : 1,
  };
}

/** `/forums?mode=production&q=ospf`; the first page is the default and is left out. */
export function forumListHref(filters: Partial<ForumListFilters>): string {
  const params = new URLSearchParams();
  if (filters.mode) params.set("mode", filters.mode);
  if (filters.q) params.set("q", filters.q);
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  const query = params.toString();
  return query ? `/forums?${query}` : "/forums";
}

/** The query string the backend list endpoint takes (mode, search, page, limit). */
export function forumApiQuery(filters: ForumListFilters): string {
  const params = new URLSearchParams({ page: String(filters.page), limit: String(FORUM_PAGE_SIZE) });
  if (filters.mode) params.set("mode", filters.mode);
  if (filters.q) params.set("search", filters.q);
  return `?${params.toString()}`;
}
