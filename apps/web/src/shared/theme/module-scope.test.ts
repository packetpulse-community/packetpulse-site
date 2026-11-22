import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MODULE_IDS, moduleForPath } from "./module-scope";

const css = readFileSync(new URL("../styles/module-scope.css", import.meta.url), "utf8");
const tokens = readFileSync(new URL("../styles/grove-tokens.css", import.meta.url), "utf8");

describe("module scoping (DEC-005, G2)", () => {
  it("maps routes to modules (applied best suggestion)", () => {
    expect(moduleForPath("/forums")).toBe("community");
    expect(moduleForPath("/forums/abc")).toBe("community");
    expect(moduleForPath("/blogs/some-post")).toBe("community");
    for (const p of ["/quizzes", "/quizzes/1", "/certificates", "/resources/2", "/recordings", "/tools/packet-lab", "/network-tools"]) {
      expect(moduleForPath(p)).toBe("learning");
    }
  });

  it("keeps admin, settings, profile and the dashboard neutral", () => {
    for (const p of ["/admin", "/admin/forums", "/settings/privacy", "/profile", "/dashboard", "/", "/forumsx"]) {
      expect(moduleForPath(p)).toBeUndefined();
    }
  });

  it("defines all four modules in CSS with soft backgrounds, and a brand default", () => {
    for (const id of MODULE_IDS) {
      expect(css).toContain(`[data-module="${id}"]`);
      expect(css).toContain(`--module-accent: var(--module-${id})`);
      expect(css).toContain(`--module-accent-soft: var(--module-${id}-soft)`);
    }
    expect(css).toMatch(/:root\s*{[^}]*--module-accent: var\(--grove-brand-text\)/);
  });

  it("defines the semantic classes", () => {
    for (const c of [".module-progress", ".module-tile", ".module-nav-active", ".module-soft"]) expect(css).toContain(c);
  });

  it("uses the Document 2 accent values (light and dark)", () => {
    const light = tokens.slice(0, tokens.indexOf("\n.dark,"));
    const dark = tokens.slice(tokens.indexOf("\n.dark,"));
    const lc = { community: "#156152", learning: "#635bca", recruitment: "#1d4f86", payments: "#6f2a5f" };
    const dc = { community: "#96d294", learning: "#b1acfe", recruitment: "#8db8e8", payments: "#e4a8d8" };
    for (const [k, v] of Object.entries(lc)) expect(light).toContain(`--module-${k}: ${v}`);
    for (const [k, v] of Object.entries(dc)) expect(dark).toContain(`--module-${k}: ${v}`);
  });
});
