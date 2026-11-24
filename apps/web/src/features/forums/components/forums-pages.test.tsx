// @vitest-environment jsdom
// SCR-010 and SCR-011 states (DES-001): list, first-use empty, zero results, error with retry, in English and Hindi,
// each scanned with axe. The server pages are called as functions with the data layer mocked.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { I18nProvider } from "@/shared/i18n";
import { LOCALES } from "@/shared/i18n/locales";
import { ApiError } from "@/shared/api/http-client";

const h = vi.hoisted(() => ({ locale: "en", listThreads: vi.fn(), getThread: vi.fn() }));
const { listThreads, getThread } = h;
vi.mock("next/headers", () => ({ cookies: async () => ({ toString: () => "", get: (n: string) => (n === "pp-locale" ? { value: h.locale } : undefined) }) }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/forums",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("next/link", () => ({
  default: ({ href, children, prefetch: _p, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/features/forums/api/forums.api", async (orig) => ({
  ...(await orig<typeof import("@/features/forums/api/forums.api")>()),
  forumsServerApi: { listThreads: h.listThreads, getThread: h.getThread, categories: vi.fn(), guidelines: vi.fn(), guidelinesStatus: vi.fn() },
}));
vi.mock("@/shared/auth/AuthProvider", () => ({ useAuth: () => null }));
vi.mock("@/features/feature-flags/hooks/useFeatureFlags", () => ({ useFeatureFlag: () => ({ enabled: true }) }));
vi.mock("@tanstack/react-query", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-query")>()),
  useQuery: () => ({ data: undefined }),
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

import ForumsPage from "@/app/(protected)/forums/page";
import ThreadDetailPage from "@/app/(protected)/forums/[id]/page";

const thread = {
  id: "t1", categoryId: "c1", title: "How does OSPF elect a DR?", content: "x", slug: "how", isPinned: false, isLocked: false, viewCount: 1250,
  replyCount: 2, lastReplyAt: "2026-11-21T00:00:00Z", mode: "production", acceptedReplyId: null,
  author: { id: "u1", firstName: "Asha", lastName: "Rao", avatarUrl: null }, category: { id: "c1", name: "Routing", slug: "routing", description: null, position: 1 }, _count: { replies: 2 },
};
const page = (data: unknown[], total = data.length) => ({ data, page: 1, limit: 10, total, totalPages: Math.max(1, Math.ceil(total / 10)) });

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

async function show(code: "en" | "hi", ui: React.ReactElement) {
  h.locale = code;
  const messages = await LOCALES[code].load();
  mounted = await render(
    <I18nProvider locale={code} messages={messages}>
      <main>{ui}</main>
    </I18nProvider>,
  );
}

describe.each(["en", "hi"] as const)("SCR-010 community list (%s)", (code) => {
  beforeEach(() => {
    h.locale = code; // the server page reads the language cookie when it is called
  });
  it("shows the list with one primary action, the count and no axe violations", async () => {
    listThreads.mockResolvedValue(page([thread], 25));
    await show(code, await ForumsPage({ searchParams: Promise.resolve({}) }));
    expect(document.querySelectorAll("h1")).toHaveLength(1);
    expect(document.body.textContent).toContain("Asha Rao");
    expect(document.querySelector('a[href="/forums/new"]')).toBeTruthy();
    expect(document.body.textContent).toContain("25"); // pagination states the total
    await expectNoViolations(document.body);
  });

  it("first use: the empty state carries the one action (the header has none)", async () => {
    listThreads.mockResolvedValue(page([]));
    await show(code, await ForumsPage({ searchParams: Promise.resolve({}) }));
    expect(document.querySelectorAll('a[href="/forums/new"]')).toHaveLength(1);
    await expectNoViolations(document.body);
  });

  it("zero results say what was searched, show removable chips and offer Clear filters", async () => {
    listThreads.mockResolvedValue(page([]));
    await show(code, await ForumsPage({ searchParams: Promise.resolve({ q: "zzzz", mode: "expert" }) }));
    expect(document.body.textContent).toContain("zzzz");
    expect(document.querySelectorAll('ul[aria-label] a').length).toBeGreaterThanOrEqual(3); // two chips and Clear all
    const clear = [...document.querySelectorAll("a")].filter((a) => a.getAttribute("href") === "/forums");
    expect(clear.length).toBeGreaterThanOrEqual(1);
    expect(listThreads).toHaveBeenCalledWith("", "?page=1&limit=10&mode=expert&search=zzzz");
    await expectNoViolations(document.body);
  });

  it("a failed load shows an alert whose retry link keeps the filters", async () => {
    listThreads.mockRejectedValue(new ApiError(500, {}));
    await show(code, await ForumsPage({ searchParams: Promise.resolve({ q: "ospf" }) }));
    expect(document.querySelector('[role="alert"]')).toBeTruthy();
    expect([...document.querySelectorAll('[role="alert"] a')].some((a) => a.getAttribute("href") === "/forums?q=ospf")).toBe(true);
    await expectNoViolations(document.body);
  });
});

describe("SCR-011 thread page", () => {
  beforeEach(() => {
    h.locale = "hi";
  });
  it("renders the title as the one heading and a missing thread is a not-found", async () => {
    getThread.mockResolvedValue({ ...thread, replies: [], lastReplyAt: thread.lastReplyAt });
    await show("hi", await ThreadDetailPage({ params: Promise.resolve({ id: "t1" }) }));
    expect(document.querySelectorAll("h1")).toHaveLength(1);
    expect(document.body.textContent).toContain("1.2k");
    getThread.mockRejectedValue(new ApiError(404, {}));
    await expect(ThreadDetailPage({ params: Promise.resolve({ id: "x" }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
