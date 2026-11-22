// @vitest-environment jsdom
// Axe scan and content checks for the profile's required details, completeness and readiness
// (PRD-003, PRD-008, SCR-012, TEST-A11Y). Contrast is covered by the route scan in a real browser.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildProfileSummary, type MemberFacts, type OnboardingStatus } from "@packetpulse/types";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { CandidateTypeConfirmation } from "./CandidateTypeConfirmation";
import { CompletenessCard, ReadinessCard } from "./ProfileSummaryCards";
import { RequiredDetailsCard } from "./RequiredDetailsCard";

vi.mock("next/navigation", () => ({ usePathname: () => "/profile", useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/features/data-rights/components/DataRightsCentre", () => ({ DataRightsCentre: () => <p>Data rights centre</p> }));

const facts = (over: Partial<MemberFacts> = {}): MemberFacts => ({
  firstName: "Asha",
  lastName: "Test",
  emailVerified: true,
  candidateType: "fresher",
  candidateTypeConfirmed: true,
  dateOfBirth: "2000-01-01",
  yearsOfExperience: 0,
  domain: "networking",
  domainOther: null,
  targetRole: "Network Engineer",
  careerGoals: null,
  bio: null,
  skillCount: 1,
  linkedin: "https://www.linkedin.com/in/asha-test",
  whatsappNumber: "+919876543210",
  currentCompany: null,
  currentCtc: null,
  noticePeriodDays: null,
  resume: { hasCurrent: false, ready: false, pendingSuggestions: 0 },
  ...over,
});

const statusOf = (f: MemberFacts, over: Partial<OnboardingStatus> = {}): OnboardingStatus => {
  const s = buildProfileSummary(f);
  return {
    complete: true,
    completedAt: "2026-01-01T00:00:00.000Z",
    missing: s.missing,
    applyBlocked: s.applyBlocked,
    nextStep: null,
    candidateType: f.candidateType,
    candidateTypeNeedsConfirmation: s.candidateTypeNeedsConfirmation,
    values: {
      dateOfBirth: f.dateOfBirth,
      yearsOfExperience: f.yearsOfExperience,
      domain: f.domain,
      domainOther: f.domainOther,
      targetRole: f.targetRole,
      careerGoals: f.careerGoals,
      linkedin: f.linkedin,
      whatsappNumber: f.whatsappNumber,
      currentCompany: f.currentCompany,
      currentCtc: f.currentCtc,
      noticePeriodDays: f.noticePeriodDays,
      skillCount: f.skillCount,
    },
    ...over,
  };
};

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
});
const withQuery = (ui: React.ReactElement) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <main data-theme="grove">
      <h1>Profile</h1>
      {ui}
    </main>
  </QueryClientProvider>
);

describe("completeness and readiness (PRD-008)", () => {
  it("are two separate cards, each with words for every item, and readiness carries the disclaimer", async () => {
    const summary = buildProfileSummary(facts());
    mounted = await render(
      withQuery(
        <>
          <CompletenessCard summary={summary} />
          <ReadinessCard summary={summary} />
        </>,
      ),
    );
    const text = mounted.container.textContent ?? "";
    expect(text).toContain("73% complete");
    expect(text).toContain("Recruiter readiness is not a promise or a guarantee of a job.");
    expect(text).toContain("Not ready yet");
    expect(mounted.container.querySelector("[role=progressbar]")?.getAttribute("aria-valuenow")).toBe("73");
    expect(mounted.container.querySelectorAll("section, [aria-labelledby]").length).toBeGreaterThanOrEqual(2);
    await expectNoViolations();
  });

  it("a ready member still sees the disclaimer", async () => {
    const summary = buildProfileSummary(facts({ resume: { hasCurrent: true, ready: true, pendingSuggestions: 0 } }));
    mounted = await render(withQuery(<ReadinessCard summary={summary} />));
    expect(mounted.container.textContent).toContain("Ready for recruiters");
    expect(mounted.container.textContent).toContain("not a promise or a guarantee of a job");
    await expectNoViolations();
  });
});

describe("required details card (SCR-012)", () => {
  it("lists what is missing and says applying is blocked", async () => {
    const f = facts({ candidateType: "experienced", currentCompany: null, linkedin: null });
    mounted = await render(withQuery(<RequiredDetailsCard initial={statusOf(f)} />));
    const text = mounted.container.textContent ?? "";
    expect(text).toContain("Still needed before you can apply for jobs");
    for (const label of ["Current company", "Current CTC", "Notice period", "LinkedIn profile"]) expect(text).toContain(label);
    // Experienced: the extra fields are there, with who-sees-it text for compensation (DES-011)
    expect(mounted.container.querySelector("#currentCtc")).not.toBeNull();
    expect(text).toContain("Only recruiters you are forwarded to can see this.");
    await expectNoViolations();
  });

  it("a Fresher has no company, CTC or notice period fields; a complete member sees that applying is open", async () => {
    mounted = await render(withQuery(<RequiredDetailsCard initial={statusOf(facts())} />));
    for (const id of ["currentCompany", "currentCtc", "noticePeriodDays"]) expect(mounted.container.querySelector(`#${id}`)).toBeNull();
    expect(mounted.container.textContent).toContain("Your required details are complete. You can apply for jobs.");
    await expectNoViolations();
  });

  it("shows the one-time confirmation for a proposed choice, naming it plainly", async () => {
    const f = facts({ candidateType: "experienced", candidateTypeConfirmed: false });
    mounted = await render(withQuery(<RequiredDetailsCard initial={statusOf(f)} />));
    expect(mounted.container.textContent).toContain("Please confirm that you are Experienced");
    expect(mounted.container.textContent).toContain("You only need to confirm it once.");
    expect([...mounted.container.querySelectorAll("button")].map((b) => b.textContent)).toContain("Confirm Experienced");
    await expectNoViolations();
  });

  it("inline errors on the profile form name the field and the rule (PRD-005, PRD-006)", async () => {
    mounted = await render(withQuery(<RequiredDetailsCard initial={statusOf(facts())} />));
    const set = (id: string, value: string) => {
      const el = mounted!.container.querySelector<HTMLInputElement>(`#${id}`)!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    };
    await act(async () => {
      set("linkedin", "https://example.com/in/asha");
      set("whatsappNumber", "+44 7911 123456");
    });
    const forms = mounted.container.querySelectorAll("form");
    await act(async () => {
      forms[forms.length - 1]!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mounted.container.querySelector("#linkedin-error")?.textContent).toContain("linkedin.com/in/your-name");
    expect(mounted.container.querySelector("#whatsappNumber-error")?.textContent).toContain("10-digit Indian mobile");
    expect(mounted.container.querySelector("#linkedin")?.getAttribute("aria-invalid")).toBe("true");
    await expectNoViolations();
  });
});

describe("the confirmation is reusable on its own", () => {
  it("renders for a proposed Fresher", async () => {
    mounted = await render(withQuery(<CandidateTypeConfirmation proposed="fresher" onConfirmed={() => undefined} />));
    expect(mounted.container.textContent).toContain("Confirm Fresher");
    await expectNoViolations();
  });
});
