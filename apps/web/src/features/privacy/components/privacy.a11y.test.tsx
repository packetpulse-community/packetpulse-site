// @vitest-environment jsdom
// SCR-012 (privacy) and SCR-038 (consent centre): every state in English and Hindi with axe. The consent wording
// itself (policy titles and summaries) comes from the backend and stays English until counsel approves a translation.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { I18nProvider } from "@/shared/i18n";
import { LOCALES } from "@/shared/i18n/locales";
import { ConsentCentre } from "./ConsentCentre";
import { ProfileVisibilityForm } from "./ProfileVisibilityForm";
import { historyText, statusText } from "../lib/consent-logic";
import { createTranslator } from "@/shared/i18n/translate";

const api = vi.hoisted(() => ({ myConsents: vi.fn(), getVisibility: vi.fn(), updateConsents: vi.fn(), updateVisibility: vi.fn() }));
vi.mock("../api/privacy.api", async (orig) => ({ ...(await orig<typeof import("../api/privacy.api")>()), privacyApi: api }));
vi.mock("next/link", () => ({ default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => <a href={href} {...r}>{children}</a> }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = "";
  vi.clearAllMocks();
});
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });
async function show(code: "en" | "hi", ui: React.ReactElement) {
  mounted = await render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider locale={code} messages={await LOCALES[code].load()}>
        <main>
          <h1>Privacy</h1>
          {ui}
        </main>
      </I18nProvider>
    </QueryClientProvider>,
  );
  await tick();
}

const item = (over = {}) => ({
  purpose: "privacy_policy", label: "Privacy Policy", description: "How we use your data.", required: true, withdrawable: false, status: "granted", outdated: false, needsAction: false,
  acceptedVersion: "1.0", changedAt: "2026-11-01T10:00:00Z", policy: { version: "1.0", summary: "We keep your data safe.", documentPath: "/privacy" }, ...over,
});

describe.each(["en", "hi"] as const)("consent centre (%s)", (code) => {
  it("lists consents with the status in words, history with dates, and passes axe", async () => {
    api.myConsents.mockResolvedValue({ items: [item(), item({ purpose: "marketing", label: "News", withdrawable: true, status: "not_given", changedAt: null, acceptedVersion: null })], needsAction: false,
      history: [{ id: "h1", label: "Privacy Policy", action: "granted", policyVersion: "1.0", source: "registration", createdAt: "2026-11-01T10:00:00Z" }] });
    await show(code, <ConsentCentre />);
    expect(document.querySelectorAll("time")).toHaveLength(2); // one history entry in the mobile list and one in the table
    expect(document.body.textContent).toContain("2026");
    await expectNoViolations(document.body);
  });

  it("empty history says what it is and offers one action", async () => {
    api.myConsents.mockResolvedValue({ items: [item()], needsAction: false, history: [] });
    await show(code, <ConsentCentre />);
    expect(document.querySelector('a[href="#consent"]')).toBeTruthy();
    await expectNoViolations(document.body);
  });

  it("a failed load shows an alert with retry", async () => {
    api.myConsents.mockRejectedValue(new Error("x"));
    await show(code, <ConsentCentre />);
    expect(document.querySelector('[role="alert"] button')).toBeTruthy();
    await expectNoViolations(document.body);
  });
});

describe.each(["en", "hi"] as const)("profile visibility (%s)", (code) => {
  it("shows each field with a plain choice, who sees it, and a Save that waits for a change", async () => {
    api.getVisibility.mockResolvedValue({
      settings: { bio: "private", professionalExperience: "private", socialLinks: "members", certifications: "private" },
      alwaysPrivate: [{ field: "email", label: "Email address" }, { field: "whatsappNumber", label: "WhatsApp number" }], updatedAt: "2026-11-02T10:00:00Z",
    });
    await show(code, <ProfileVisibilityForm />);
    expect(document.querySelectorAll("fieldset")).toHaveLength(4);
    expect((document.querySelector("button[type=submit]") as HTMLButtonElement).disabled).toBe(true);
    await expectNoViolations(document.body);
  });
});

describe("consent history sentences", () => {
  it("are built from messages, so Hindi is not English", async () => {
    const hi = createTranslator("hi", await LOCALES.hi.load());
    expect(historyText({ action: "granted", policyVersion: "2.0", source: "registration" })).toBe("Accepted version 2.0 at sign-up");
    expect(historyText({ action: "granted", policyVersion: "2.0", source: "registration" }, hi)).not.toMatch(/Accepted/);
    expect(statusText({ status: "not_given", outdated: false, acceptedVersion: null, changedAt: null } as never)).toBe("Not given yet");
  });
});
