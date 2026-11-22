// @vitest-environment jsdom
// TEST-045: the language switch persists; the shell renders in Hindi; the wordmark replaces the image logo (OPEN-02);
// all of it passes axe (PRD-049).
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { BrandLogo } from "@/shared/components/BrandLogo";
import { WorkspaceLabel, workspaceKind } from "@/shared/layouts/WorkspaceLabel";
import { AuthProvider } from "@/shared/auth/AuthProvider";
import { Navbar } from "@/features/landing/components/Navbar";
import { Footer } from "@/features/landing/components/Footer";
import { NotFoundScreen } from "@/shared/components/NotFoundScreen";
import { ThemeSwitch } from "@/shared/theme/ThemeSwitch";
import { I18nProvider } from "./I18nProvider";
import { LanguageSwitch } from "./LanguageSwitch";
import { LOCALES } from "./locales";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), refresh }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, prefetch: _p, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const user = (roles: string[]) => ({
  id: "u1", firstName: "Asha", lastName: "Rao", email: "a@example.test", avatarUrl: null, bio: null,
  isApproved: true, emailVerified: true, roles, permissions: [],
});

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = "";
  document.cookie = "pp-locale=; Max-Age=0; Path=/";
  document.documentElement.removeAttribute("lang");
  document.documentElement.removeAttribute("dir");
  refresh.mockClear();
});

async function choose(select: HTMLSelectElement, value: string) {
  await act(async () => {
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

describe("LanguageSwitch", () => {
  it("is a labelled native select listing every registered language in its own name", async () => {
    mounted = await render(<I18nProvider locale="en"><LanguageSwitch /></I18nProvider>);
    const select = document.querySelector("select")!;
    expect(select.labels?.[0]?.textContent).toBe("Language");
    expect([...select.options].map((o) => o.textContent)).toEqual(Object.values(LOCALES).map((l) => l.nativeName));
    expect(select.value).toBe("en");
    await expectNoViolations();
  });

  it("persists the choice in a server-readable cookie, sets lang/dir on <html>, and re-renders from the server", async () => {
    mounted = await render(<I18nProvider locale="en"><LanguageSwitch /></I18nProvider>);
    await choose(document.querySelector("select")!, "hi");
    expect(document.cookie).toContain("pp-locale=hi");
    expect(document.documentElement.getAttribute("lang")).toBe("hi");
    expect(document.documentElement.getAttribute("dir")).toBe("ltr");
    expect(document.documentElement.getAttribute("data-script")).toBe("devanagari");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("announces the change, in the new language, to assistive technology", async () => {
    const view = (locale: "en" | "hi", messages: Record<string, string>) => (
      <I18nProvider locale={locale} messages={messages}><LanguageSwitch /></I18nProvider>
    );
    mounted = await render(view("en", await LOCALES.en.load()));
    const live = () => document.querySelector('[role="status"][aria-live="polite"]')!.textContent;
    expect(live()).toBe("");
    await act(async () => mounted!.root.render(view("hi", await LOCALES.hi.load())));
    expect(live()).toBe("भाषा बदलकर हिन्दी कर दी गई");
    expect(document.querySelector("select")!.value).toBe("hi");
  });
});

describe("Hindi shell", () => {
  it("Navbar, Footer, theme switch and not-found screen render Hindi and pass axe", async () => {
    const hi = await LOCALES.hi.load();
    mounted = await render(
      <I18nProvider locale="hi" messages={hi}>
        <Navbar />
        <main>
          <ThemeSwitch />
          <NotFoundScreen mode="embedded" />
        </main>
        <Footer />
      </I18nProvider>,
    );
    const text = document.body.textContent!;
    for (const expected of ["हमारे बारे में", "साइन इन", "पेज नहीं मिला", "त्वरित लिंक", "डार्क"]) expect(text).toContain(expected);
    expect(text).not.toContain("Quick Links");
    await expectNoViolations();
  });
});

describe("workspace label (Document 2 section 7 header)", () => {
  it("follows the most senior role", () => {
    expect(workspaceKind(["member"])).toBe("member");
    expect(workspaceKind(["member", "moderator"])).toBe("moderator");
    expect(workspaceKind(["moderator", "admin"])).toBe("admin");
    expect(workspaceKind(["super_admin"])).toBe("admin");
    expect(workspaceKind(undefined)).toBe("member");
  });

  it("renders the translated label", async () => {
    const hi = await LOCALES.hi.load();
    mounted = await render(
      <I18nProvider locale="hi" messages={hi}>
        <AuthProvider user={user(["admin"]) as never}><WorkspaceLabel /></AuthProvider>
      </I18nProvider>,
    );
    expect(document.querySelector("[data-workspace='admin']")?.textContent).toBe("एडमिन कार्यक्षेत्र");
  });
});

describe("wordmark (OPEN-02)", () => {
  it('is named "PacketPulse", drawn in code, with no image file', async () => {
    mounted = await render(<a href="/"><BrandLogo /></a>);
    const logo = document.querySelector('[role="img"]')!;
    expect(logo.getAttribute("aria-label")).toBe("PacketPulse");
    expect(document.querySelector("img")).toBeNull();
    expect(document.querySelector("svg[data-brand-mark] circle.fill-accent")).not.toBeNull();
    expect(document.querySelector("svg[data-brand-mark] circle.stroke-primary-text")).not.toBeNull();
    expect(logo.textContent).toBe("PacketPulse");
    await expectNoViolations();
  });
});
