import { describe, expect, it } from "vitest";
import { isLeavingClick, type AnchorLike, type ClickLike } from "./leave-guard-logic";

const click = (over: Partial<ClickLike> = {}): ClickLike => ({ defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...over });
const link = (href: string, over: Partial<AnchorLike> & { download?: boolean } = {}): AnchorLike => ({
  href,
  target: over.target,
  hasAttribute: (n) => n === "download" && !!over.download,
});
const here = "https://pp.test/onboarding?step=2";

describe("isLeavingClick", () => {
  it("guards a plain click to another page or another site", () => {
    expect(isLeavingClick(click(), link("https://pp.test/dashboard"), here)).toBe(true);
    expect(isLeavingClick(click(), link("https://example.org/"), here)).toBe(true);
  });
  it("does not guard new-tab clicks, downloads, hash links, the same page or non-web links", () => {
    expect(isLeavingClick(click({ ctrlKey: true }), link("https://pp.test/a"), here)).toBe(false);
    expect(isLeavingClick(click({ metaKey: true }), link("https://pp.test/a"), here)).toBe(false);
    expect(isLeavingClick(click({ button: 1 }), link("https://pp.test/a"), here)).toBe(false);
    expect(isLeavingClick(click(), link("https://pp.test/a", { target: "_blank" }), here)).toBe(false);
    expect(isLeavingClick(click(), link("https://pp.test/a", { download: true }), here)).toBe(false);
    expect(isLeavingClick(click(), link("https://pp.test/onboarding?step=2#top"), here)).toBe(false);
    expect(isLeavingClick(click(), link("mailto:a@b.test"), here)).toBe(false);
    expect(isLeavingClick(click({ defaultPrevented: true }), link("https://pp.test/a"), here)).toBe(false);
    expect(isLeavingClick(click(), null, here)).toBe(false);
  });
  it("treats a different query string as leaving", () => {
    expect(isLeavingClick(click(), link("https://pp.test/onboarding?step=3"), here)).toBe(true);
  });
});
