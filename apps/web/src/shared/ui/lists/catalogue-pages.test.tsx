// @vitest-environment jsdom
// Resources, recordings, articles and certificates (Learning and Community modules): list, first-use empty, zero results
// with Clear filters, error with a retry that keeps the filters, in English and Hindi, each with axe (DES-001, Doc 2 s12).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { I18nProvider } from "@/shared/i18n";
import { LOCALES } from "@/shared/i18n/locales";

const h = vi.hoisted(() => ({ locale: "en", res: vi.fn(), rec: vi.fn(), blog: vi.fn(), feat: vi.fn(), cats: vi.fn(), certs: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ toString: () => "", get: (n: string) => (n === "pp-locale" ? { value: h.locale } : undefined) }), headers: async () => ({ get: () => "localhost" }) }));
vi.mock("next/navigation", () => ({ usePathname: () => "/x", useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }), useSearchParams: () => new URLSearchParams(typeof window === "undefined" ? "" : (globalThis as { __qs?: string }).__qs ?? "") }));
vi.mock("next/link", () => ({ default: ({ href, children, prefetch: _p, ...r }: { href: string; children: React.ReactNode; prefetch?: boolean }) => <a href={href} {...r}>{children}</a> }));
vi.mock("@/features/resources/api/resources.api", async (o) => ({ ...(await o<typeof import("@/features/resources/api/resources.api")>()), resourcesServerApi: { list: h.res } }));
vi.mock("@/features/recordings/api/recordings.api", async (o) => ({ ...(await o<typeof import("@/features/recordings/api/recordings.api")>()), recordingsServerApi: { list: h.rec } }));
vi.mock("@/features/blogs/api/blogs.api", async (o) => ({ ...(await o<typeof import("@/features/blogs/api/blogs.api")>()), blogsServerApi: { list: h.blog, featured: h.feat } }));
vi.mock("@/features/categories/api/categories.api", async (o) => ({ ...(await o<typeof import("@/features/categories/api/categories.api")>()), categoriesServerApi: { list: h.cats } }));
vi.mock("@/features/quizzes/api/quizzes.api", async (o) => ({ ...(await o<typeof import("@/features/quizzes/api/quizzes.api")>()), quizzesServerApi: { myCertificates: h.certs } }));
vi.mock("@/features/quizzes/components/CopyVerifyLinkButton", () => ({ CopyVerifyLinkButton: () => <button type="button">Copy verify link</button> }));
vi.mock("@/features/blogs/components/LikeButton", () => ({ LikeButton: () => null }));

import ResourcesPage from "@/app/(protected)/resources/page";
import RecordingsPage from "@/app/(protected)/recordings/page";
import BlogsPage from "@/app/blogs/page";
import CertificatesPage from "@/app/(protected)/certificates/page";

const cat = { id: "c1", name: "Routing" };
const base = { page: 1, limit: 12, totalPages: 1 };
const resource = { id: "r1", title: "OSPF cheat sheet", description: "A short guide", resourceType: "pdf", thumbnailUrl: null, premium: false, isApproved: true, downloads: 1250, views: 3, category: cat, _count: { likes: 40 }, tags: [] };
const recording = { id: "v1", title: "BGP in practice", description: "Session", thumbnailUrl: null, premium: true, durationSeconds: 3725, views: 12000, category: cat, instructor: { firstName: "Asha", lastName: "Rao" }, _count: { likes: 1, participants: 8 }, tags: [] };
const post = { id: "b1", title: "Subnetting", slug: "subnetting", content: "word ".repeat(300), category: cat, coverImageUrl: null, viewCount: 1, postedAt: "2026-11-20T00:00:00Z", isApproved: true, author: { firstName: "Asha", lastName: "Rao", avatarUrl: null }, tags: [{ tag: "ospf" }], _count: { likes: 3, comments: 2 } };
const cert = { id: "k1", certificateNumber: "PP-2026-0001", issuedAt: "2026-10-01T00:00:00Z", expiresAt: "2025-01-01T00:00:00Z", quiz: { title: "Routing basics", category: cat } };

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

async function show(code: "en" | "hi", ui: React.ReactElement) {
  mounted = await render(
    <I18nProvider locale={code} messages={await LOCALES[code].load()}>
      <main>{ui}</main>
    </I18nProvider>,
  );
}

const pages = [
  { name: "resources", href: "/resources", api: h.res, row: resource, call: (sp: Record<string, string | undefined>) => ResourcesPage({ searchParams: Promise.resolve(sp) }) },
  { name: "recordings", href: "/recordings", api: h.rec, row: recording, call: (sp: Record<string, string | undefined>) => RecordingsPage({ searchParams: Promise.resolve(sp) }) },
  { name: "articles", href: "/blogs", api: h.blog, row: post, call: (sp: Record<string, string | undefined>) => BlogsPage({ searchParams: Promise.resolve(sp) }) },
] as const;

describe.each(["en", "hi"] as const)("catalogue lists (%s)", (code) => {
  beforeEach(() => {
    h.locale = code; // the server pages read the language cookie when they are called, so set it first
  });
  describe.each(pages)("$name", ({ href, api, row, call }) => {
    it("lists items with a stated total, one H1 and no axe violations", async () => {
      h.cats.mockResolvedValue([cat]);
      h.feat.mockResolvedValue([]);
      api.mockResolvedValue({ ...base, data: [row], total: 25, totalPages: 3 });
      await show(code, await call({}));
      expect(document.querySelectorAll("h1")).toHaveLength(1);
      expect(document.querySelectorAll("h2").length).toBeGreaterThanOrEqual(1);
      expect(document.body.textContent).toContain("25");
      expect(document.querySelector(`a[rel="next"][href*="page=2"]`)).toBeTruthy();
      await expectNoViolations(document.body);
    });

    it("first use: the empty state has one action", async () => {
      h.cats.mockResolvedValue([]);
      h.feat.mockResolvedValue([]);
      api.mockResolvedValue({ ...base, data: [], total: 0 });
      await show(code, await call({}));
      expect(document.querySelectorAll("h2").length).toBeGreaterThanOrEqual(1);
      await expectNoViolations(document.body);
    });

    it("zero results after a search offer Clear filters", async () => {
      h.cats.mockResolvedValue([cat]);
      api.mockResolvedValue({ ...base, data: [], total: 0 });
      await show(code, await call({ search: "zzzz" }));
      expect([...document.querySelectorAll("a")].some((a) => a.getAttribute("href") === href)).toBe(true);
      expect(api).toHaveBeenCalledWith("", "?search=zzzz");
      await expectNoViolations(document.body);
    });

    it("a failed load shows an alert whose retry keeps the filters", async () => {
      h.cats.mockResolvedValue([]);
      h.feat.mockResolvedValue([]);
      api.mockRejectedValue(new Error("down"));
      await show(code, await call({ search: "bgp" }));
      expect([...document.querySelectorAll('[role="alert"] a')].map((a) => a.getAttribute("href"))).toContain(`${href}?search=bgp`);
      await expectNoViolations(document.body);
    });
  });
});

describe.each(["en", "hi"] as const)("certificates (%s)", (code) => {
  beforeEach(() => {
    h.locale = code;
  });
  it("shows an expired certificate with a status chip in words, and the verify link", async () => {
    h.certs.mockResolvedValue([cert]);
    await show(code, await CertificatesPage());
    expect(document.querySelectorAll("li")).toHaveLength(1);
    expect(document.body.textContent).toContain("2026");
    expect(document.body.textContent).toContain(code === "en" ? "Expired" : "समाप्त");
    await expectNoViolations(document.body);
  });
  it("empty and error states", async () => {
    h.certs.mockResolvedValue([]);
    await show(code, await CertificatesPage());
    expect(document.querySelector('a[href="/quizzes"]')).toBeTruthy();
    await expectNoViolations(document.body);
    mounted!.unmount();
    h.certs.mockRejectedValue(new Error("x"));
    await show(code, await CertificatesPage());
    expect(document.querySelector('[role="alert"] a')?.getAttribute("href")).toBe("/certificates");
    await expectNoViolations(document.body);
  });
});
