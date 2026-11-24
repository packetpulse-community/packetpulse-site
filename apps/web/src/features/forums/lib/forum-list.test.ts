import { describe, expect, it } from "vitest";
import { forumApiQuery, forumListHref, parseForumFilters } from "./forum-list";

describe("community list filters live in the URL", () => {
  it("reads mode, search and page and ignores anything invalid", () => {
    expect(parseForumFilters({ mode: "production", q: "  ospf  ", page: "3" })).toEqual({ mode: "production", q: "ospf", page: 3 });
    expect(parseForumFilters({ mode: "nonsense", q: "   ", page: "-4" })).toEqual({ mode: undefined, q: undefined, page: 1 });
    expect(parseForumFilters({}).page).toBe(1);
  });

  it("builds links that keep the other filters and leave the first page out", () => {
    expect(forumListHref({})).toBe("/forums");
    expect(forumListHref({ mode: "expert", q: "bgp peering", page: 1 })).toBe("/forums?mode=expert&q=bgp+peering");
    expect(forumListHref({ mode: "expert", page: 2 })).toBe("/forums?mode=expert&page=2");
  });

  it("asks the backend for 10 per page with its own search parameter name", () => {
    expect(forumApiQuery({ mode: "learning", q: "dr", page: 2 })).toBe("?page=2&limit=10&mode=learning&search=dr");
  });
});
