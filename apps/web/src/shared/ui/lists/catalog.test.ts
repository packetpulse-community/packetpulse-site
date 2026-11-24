import { describe, expect, it } from "vitest";
import { catalogQuery } from "./catalog";

describe("catalogue list queries (Document 2 section 10: the filter state is kept)", () => {
  it("keeps only known filters, trims, and reports whether any filter is set", () => {
    const c = catalogQuery({ search: " ospf ", categoryId: "c1", junk: "x", page: "2" }, ["search", "categoryId", "tag"]);
    expect(c.query).toBe("?search=ospf&categoryId=c1&page=2");
    expect(c.filtered).toBe(true);
    expect(catalogQuery({ page: "3" }, ["search"]).filtered).toBe(false); // a page number alone is not a filter
  });
  it("builds page links that keep the filters and leave page 1 out", () => {
    const c = catalogQuery({ search: "bgp", page: "2" }, ["search"]);
    expect(c.hrefForPage("/blogs", 1)).toBe("/blogs?search=bgp");
    expect(c.hrefForPage("/blogs", 3)).toBe("/blogs?search=bgp&page=3");
    expect(catalogQuery({}, ["search"]).hrefForPage("/blogs", 1)).toBe("/blogs");
  });
});
