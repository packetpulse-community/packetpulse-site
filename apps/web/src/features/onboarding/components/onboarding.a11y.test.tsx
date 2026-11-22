// @vitest-environment jsdom
// Axe scan of the sign-up verification and onboarding screens (TASK-022, TASK-023, TEST-A11Y). Contrast
// is covered by the route scan in a real browser; this checks names, labels, errors and structure.
import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import type { OnboardingStatus } from "@packetpulse/types";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { OnboardingFlow } from "./OnboardingFlow";
import { VerifyEmailCodeForm } from "@/features/auth/components/VerifyEmailCodeForm";

vi.mock("next/navigation", () => ({
  usePathname: () => "/onboarding",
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

// The resume centre and the data-rights page have their own axe scans; here they are stand-ins.
vi.mock("@/features/resumes/components/ResumeCentre", () => ({ ResumeCentre: () => <p>Resume centre</p> }));
vi.mock("@/features/data-rights/components/DataRightsCentre", () => ({ DataRightsCentre: () => <p>Data rights centre</p> }));

const status = (over: Partial<OnboardingStatus> = {}): OnboardingStatus => ({
  complete: false,
  completedAt: null,
  missing: ["candidateType", "dateOfBirth", "yearsOfExperience", "domain", "targetRole", "skills", "linkedin", "whatsapp"],
  applyBlocked: true,
  nextStep: "choice",
  candidateType: null,
  candidateTypeNeedsConfirmation: false,
  values: {
    dateOfBirth: null,
    yearsOfExperience: null,
    domain: null,
    domainOther: null,
    targetRole: null,
    careerGoals: null,
    linkedin: null,
    whatsappNumber: null,
    currentCompany: null,
    currentCtc: null,
    noticePeriodDays: null,
    skillCount: 0,
  },
  ...over,
});

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
});

const withQuery = (ui: React.ReactElement) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>
);

describe("sign-up verification and onboarding have no axe violations", () => {
  it("the email code screen, empty and with errors", async () => {
    mounted = await render(withQuery(<VerifyEmailCodeForm codeJustSent />));
    await expectNoViolations();
    const form = mounted.container.querySelector("form")!;
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mounted.container.querySelector("#verify-email-error, #verify-code-error")).not.toBeNull();
    await expectNoViolations();
  });

  it.each([
    ["choice", "fresher"],
    ["about", "fresher"],
    ["work", "fresher"],
    ["work", "experienced"],
    ["contact", "fresher"],
    ["resume", "fresher"],
  ] as const)("the %s step for a %s", async (step, type) => {
    mounted = await render(withQuery(<OnboardingFlow initial={status({ nextStep: step, candidateType: type })} taxonomy={[]} initialSkills={[]} />));
    expect(mounted.container.querySelector("h1")?.textContent).toBeTruthy();
    expect(mounted.container.textContent).toContain("Still needed before you can apply for jobs");
    await expectNoViolations();
  });

  it("an Experienced member is asked for company, CTC and notice period; a Fresher is not (PRD-003)", async () => {
    mounted = await render(withQuery(<OnboardingFlow initial={status({ nextStep: "work", candidateType: "experienced" })} taxonomy={[]} initialSkills={[]} />));
    for (const id of ["targetRole", "currentCompany", "currentCtc", "noticePeriodDays"]) expect(mounted.container.querySelector(`#${id}`)).not.toBeNull();
    expect(mounted.container.querySelector("#careerGoals")?.closest("div")?.textContent).toContain("(optional)");
    mounted.unmount();
    mounted = await render(withQuery(<OnboardingFlow initial={status({ nextStep: "work", candidateType: "fresher" })} taxonomy={[]} initialSkills={[]} />));
    expect(mounted.container.querySelector("#targetRole")).not.toBeNull();
    for (const id of ["currentCompany", "currentCtc", "noticePeriodDays"]) expect(mounted.container.querySelector(`#${id}`)).toBeNull();
  });

  it("the choice step shows both choices with their rules, and an error when none is picked", async () => {
    mounted = await render(withQuery(<OnboardingFlow initial={status()} taxonomy={[]} initialSkills={[]} />));
    expect(mounted.container.textContent).toContain("Under 1 year of experience, an intern, a student, or project work only.");
    expect(mounted.container.querySelectorAll("input[type=radio]")).toHaveLength(2);
    await act(async () => {
      mounted!.container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mounted.container.querySelector("#candidateType-error")?.textContent).toContain("Choose Fresher or Experienced");
    await expectNoViolations();
  });

  it("the about step with inline field errors", async () => {
    mounted = await render(withQuery(<OnboardingFlow initial={status({ nextStep: "about", candidateType: "fresher" })} taxonomy={[]} initialSkills={[]} />));
    const form = mounted.container.querySelector("form")!;
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    const alerts = [...mounted.container.querySelectorAll("[id$='-error']")].map((n) => n.textContent);
    expect(alerts.length).toBeGreaterThanOrEqual(3);
    expect(mounted.container.querySelector("#dateOfBirth")?.getAttribute("aria-invalid")).toBe("true");
    expect(mounted.container.querySelector("#yearsOfExperience")?.getAttribute("aria-invalid")).toBe("true");
    expect(mounted.container.querySelector("#domain")?.getAttribute("aria-invalid")).toBe("true");
    await expectNoViolations();
  });

  it("an under-18 date of birth stops with a plain explanation and offers deletion; nothing is sent (PRD-004)", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    mounted = await render(withQuery(<OnboardingFlow initial={status({ nextStep: "about", candidateType: "fresher" })} taxonomy={[]} initialSkills={[]} />));
    const set = (id: string, value: string) => {
      const el = mounted!.container.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`)!;
      const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
      el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
    };
    const young = new Date();
    young.setUTCFullYear(young.getUTCFullYear() - 16);
    await act(async () => {
      set("dateOfBirth", young.toISOString().slice(0, 10));
      set("yearsOfExperience", "0");
      set("domain", "networking");
    });
    await act(async () => {
      mounted!.container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mounted.container.querySelector("h1")?.textContent).toBe("We cannot create a profile");
    expect(mounted.container.textContent).toContain("PacketPulse is for members aged 18 or older");
    expect(mounted.container.textContent).toContain("We have not saved the date you typed");
    expect([...mounted.container.querySelectorAll("button")].map((b) => b.textContent)).toContain("Delete my account");
    expect(fetchSpy.mock.calls.filter(([url, init]) => String(url).includes("/onboarding") && (init as RequestInit | undefined)?.method === "PUT")).toHaveLength(0);
    await expectNoViolations();
    fetchSpy.mockRestore();
  });

  it("the skills step with nothing saved keeps Continue disabled", async () => {
    mounted = await render(withQuery(<OnboardingFlow initial={status({ nextStep: "skills", candidateType: "fresher" })} taxonomy={[]} initialSkills={[]} />));
    const buttons = [...mounted.container.querySelectorAll("button")];
    expect(buttons.find((b) => b.textContent === "Continue")?.disabled).toBe(true);
    await expectNoViolations();
  });
});
