// Shared by the catalogue list pages (resources, recordings, articles): which URL parameters count as filters,
// the query the backend list endpoint takes, and the link to another page of the same list.

export function catalogQuery(params: Record<string, string | undefined>, filterKeys: readonly string[]): { query: string; filtered: boolean; hrefForPage: (basePath: string, page: number) => string } {
  const q = new URLSearchParams();
  for (const key of [...filterKeys, "page"]) {
    const value = params[key]?.trim();
    if (value) q.set(key, value.slice(0, 100));
  }
  const filtered = filterKeys.some((k) => Boolean(params[k]?.trim()));
  return {
    query: q.toString() ? `?${q.toString()}` : "",
    filtered,
    hrefForPage(basePath, page) {
      const next = new URLSearchParams(q);
      if (page > 1) next.set("page", String(page));
      else next.delete("page");
      return next.toString() ? `${basePath}?${next.toString()}` : basePath;
    },
  };
}

/** The same list with the filters kept for the retry link of an error state. */
export const catalogSelfHref = (basePath: string, query: string) => `${basePath}${query}`;
