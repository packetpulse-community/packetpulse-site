// @vitest-environment jsdom
// SCR-012 (Document 3): the profile page by section, in English and Hindi, with its error state, each scanned with axe.
// One section is shown at a time, so each has at most one primary action (DES-008).
import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { buildProfileSummary, type MemberFacts, type OnboardingStatus } from "@packetpulse/types";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { I18nProvider } from "@/shared/i18n";
import { LOCALES } from "@/shared/i18n/locales";

const h = vi.hoisted(() => ({ locale: "en", status: vi.fn(), summary: vi.fn(), reputation: vi.fn(), taxonomy: vi.fn(), mine: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ toString: () => "", get: (n: string) => (n === "pp-locale" ? { value: h.locale } : undefined) }) }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/profile",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  redirect: () => {
    throw new Error("redirect");
  },
}));
vi.mock("next/link", () => ({ default: ({ href, children, prefetch: _p, ...r }: { href: string; children: React.ReactNode; prefetch?: boolean }) => <a href={href} {...r}>{children}</a> }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/shared/auth/session", () => ({ getCurrentUser: async () => ({ id: "u1", firstName: "Asha", lastName: "Rao", email: "asha@example.test", bio: null, roles: ["member"], permissions: [] }) }));
vi.mock("@/features/onboarding/api/onboarding.api", async (orig) => ({ ...(await orig<typeof import("@/features/onboarding/api/onboarding.api")>()), onboardingServerApi: { status: h.status, summary: h.summary } }));
vi.mock("@/features/forums/api/forums.api", async (orig) => ({ ...(await orig<typeof import("@/features/forums/api/forums.api")>()), forumsServerApi: { reputation: h.reputation } }));
vi.mock("@/features/skills/api/skills.api", async (orig) => ({ ...(await orig<typeof import("@/features/skills/api/skills.api")>()), skillsServerApi: { taxonomy: h.taxonomy, mine: h.mine } }));
vi.mock("./ChangePasswordForm", () => ({ ChangePasswordForm: () => <p>Change password form</p> }));

import ProfilePage from "@/app/(protected)/profile/page";

const facts: MemberFacts = {
  firstName: "Asha", lastName: "Rao", emailVerified: true, candidateType: "fresher", candidateTypeConfirmed: true, dateOfBirth: "2000-01-01", yearsOfExperience: 0,
  domain: "networking", domainOther: null, targetRole: "Network Engineer", careerGoals: null, bio: null, skillCount: 1, linkedin: "https://www.linkedin.com/in/asha",
  whatsappNumber: "+919876543210", currentCompany: null, currentCtc: null, noticePeriodDays: null, resume: { hasCurrent: false, ready: false, pendingSuggestions: 0 },
};
const summary = buildProfileSummary(facts);
const status = (): OnboardingStatus => ({
  complete: true, completedAt: "2026-01-01T00:00:00.000Z", missing: summary.missing, applyBlocked: summary.applyBlocked, nextStep: null, candidateType: "fresher", candidateTypeNeedsConfirmation: false,
  values: { dateOfBirth: facts.dateOfBirth, yearsOfExperience: 0, domain: "networking", domainOther: null, targetRole: facts.targetRole, careerGoals: null, linkedin: facts.linkedin, whatsappNumber: facts.whatsappNumber, currentCompany: null, currentCtc: null, noticePeriodDays: null, skillCount: 1 },
});

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

async function show(code: "en" | "hi", section?: string) {
  h.locale = code;
  const ui = await ProfilePage({ searchParams: Promise.resolve({ section }) });
  mounted = await render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nProvider locale={code} messages={await LOCALES[code].load()}>
        <main>{ui}</main>
      </I18nProvider>
    </QueryClientProvider>,
  );
}

describe.each(["en", "hi"] as const)("SCR-012 profile (%s)", (code) => {
  it("overview: completeness and readiness side by side, required details, one H1, one primary action", async () => {
    h.status.mockResolvedValue(status());
    h.summary.mockResolvedValue(summary);
    h.reputation.mockResolvedValue({ userId: "u1", points: 12, level: "New", acceptedAnswers: 0 });
    await show(code);
    expect(document.querySelectorAll("h1")).toHaveLength(1);
    expect(document.querySelector('[data-testid="completeness-percent"]')).toBeTruthy();
    expect(document.querySelectorAll("nav[aria-label] a[aria-current='page']")).toHaveLength(1);
    expect(document.querySelectorAll("button[type=submit]")).toHaveLength(1); // Save required details
    await expectNoViolations(document.body);
  });

  it("overview error: an alert with a retry that returns to the same section", async () => {
    h.status.mockRejectedValue(new Error("down"));
    h.summary.mockRejectedValue(new Error("down"));
    h.reputation.mockResolvedValue(null);
    await show(code);
    expect(document.querySelector('[role="alert"]')).toBeTruthy();
    expect(document.querySelector('[role="alert"] a')?.getAttribute("href")).toBe("/profile");
    await expectNoViolations(document.body);
  });

  it("about: the details form with a leave-guarded Save that is disabled until something changes", async () => {
    await show(code, "about");
    const save = [...document.querySelectorAll("button[type=submit]")];
    expect(save).toHaveLength(1);
    expect((save[0] as HTMLButtonElement).disabled).toBe(true);
    expect((document.querySelector("#firstName") as HTMLInputElement).maxLength).toBe(60); // names up to 60 characters
    await expectNoViolations(document.body);
  });

  it("skills: the picker, and an error state when the taxonomy cannot load", async () => {
    h.taxonomy.mockResolvedValue({ skills: [] });
    h.mine.mockResolvedValue([]);
    await show(code, "skills");
    expect(document.querySelector("#skill-search")).toBeTruthy();
    await expectNoViolations(document.body);
    mounted!.unmount();
    h.taxonomy.mockRejectedValue(new Error("x"));
    await show(code, "skills");
    expect(document.querySelector('[role="alert"] a')?.getAttribute("href")).toBe("/profile?section=skills");
  });

  it("privacy and data: four linked cards, none of them a primary button", async () => {
    await show(code, "privacy");
    const links = [...document.querySelectorAll("section a")].map((a) => a.getAttribute("href"));
    expect(links).toEqual(["/profile/resume", "/settings/privacy", "/settings/notifications", "/settings/data-rights"]);
    await expectNoViolations(document.body);
  });

  it("security: the password form", async () => {
    await show(code, "security");
    expect(document.body.textContent).toContain("Change password form");
  });
});
