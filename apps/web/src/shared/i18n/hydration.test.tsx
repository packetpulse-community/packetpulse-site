// @vitest-environment jsdom
// Regression guard for React hydration error #418 (server and client text differ) in the shared shell.
// The shell is rendered to a string the way the server does it (Hindi, dark, as a signed-in member), then hydrated in
// jsdom with the same props. Any recoverable error, or any console error mentioning hydration, fails the test.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "@/test/axe";
import { AuthProvider } from "@/shared/auth/AuthProvider";
import { WorkflowShell } from "@/shared/layouts/WorkflowShell";
import { Navbar } from "@/features/landing/components/Navbar";
import { Footer } from "@/features/landing/components/Footer";
import { I18nProvider } from "./I18nProvider";
import { LOCALES, type LocaleCode } from "./locales";

vi.mock("next/navigation", () => ({
  usePathname: () => "/forums",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, prefetch: _p, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/features/notifications/api/notifications.api", () => ({
  notificationsApi: { list: async () => ({ items: [] }), unreadCount: async () => ({ count: 0 }), markRead: async () => {} },
}));
vi.mock("@/features/privacy/api/privacy.api", () => ({
  privacyApi: { myConsents: async () => ({ needsAction: false, items: [] }) },
  privacyKeys: { consents: ["consents"] },
}));
vi.mock("@/shared/hooks/useRealtime", () => ({ useRealtime: () => {} }));

const user = {
  id: "u1", firstName: "Asha", lastName: "Rao", email: "a@example.test", avatarUrl: null, bio: null,
  isApproved: true, emailVerified: true, roles: ["member"], permissions: ["forums:create", "quizzes:attempt"],
};

let container: HTMLElement | undefined;
afterEach(() => {
  container?.remove();
  container = undefined;
  document.documentElement.className = "";
});

async function tree(locale: LocaleCode, ui: () => React.ReactElement) {
  const messages = await LOCALES[locale].load();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return () => (
    <QueryClientProvider client={client}>
      <I18nProvider locale={locale} messages={messages}>{ui()}</I18nProvider>
    </QueryClientProvider>
  );
}

async function expectHydratesCleanly(make: () => React.ReactElement, dark: boolean) {
  // What the server sends: rendered with the same props, before any browser state exists.
  const html = renderToString(make());
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.setAttribute("data-theme-preference", dark ? "dark" : "light");
  container = document.createElement("div");
  container.innerHTML = html;
  document.body.appendChild(container);

  const recoverable: unknown[] = [];
  const errors: string[] = [];
  const spy = vi.spyOn(console, "error").mockImplementation((...a) => void errors.push(a.map(String).join(" ")));
  await act(async () => {
    hydrateRoot(container!, make(), { onRecoverableError: (e) => recoverable.push(e) });
  });
  spy.mockRestore();
  expect(recoverable.map(String)).toEqual([]);
  expect(errors.filter((e) => /hydrat|did not match|didn't match/i.test(e))).toEqual([]);
}

describe("shell hydrates without a text mismatch", () => {
  for (const locale of ["en", "hi"] as const) {
    for (const dark of [false, true]) {
      it(`signed-in shell, ${locale}, ${dark ? "dark" : "light"}`, async () => {
        const make = await tree(locale, () => (
          <AuthProvider user={user as never}>
            <WorkflowShell>
              <h1>Community</h1>
            </WorkflowShell>
          </AuthProvider>
        ));
        await expectHydratesCleanly(make, dark);
      });
    }

    it(`public Navbar and Footer, ${locale}`, async () => {
      const make = await tree(locale, () => (
        <>
          <Navbar />
          <main />
          <Footer />
        </>
      ));
      await expectHydratesCleanly(make, true);
    });
  }
});

describe("the guard itself", () => {
  it("fails when server and client text differ", async () => {
    // jsdom has a window on both passes, so differ on a value that changes between the two renders.
    let calls = 0;
    const Flaky = () => <p>{`render ${++calls > 1 ? "client" : "server"}`}</p>;
    await expect(expectHydratesCleanly(() => <Flaky />, false)).rejects.toThrow();
    container?.remove();
  });
});
