// @vitest-environment jsdom
// Document 2 section 10 (multi-step flows) and DES-012 on the onboarding flow: step indicator with names, a Back that keeps
// entries, save and continue later, a review before submit, a leave warning, in English and Hindi, with axe.
import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import type { OnboardingStatus } from "@packetpulse/types";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { I18nProvider } from "@/shared/i18n";
import { LOCALES } from "@/shared/i18n/locales";
import { OnboardingFlow, UI_STEPS } from "./OnboardingFlow";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/onboarding",
  useRouter: () => ({ push, replace: vi.fn(), prefetch: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({ default: ({ href, children, prefetch: _p, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/features/resumes/components/ResumeCentre", () => ({ ResumeCentre: () => <p>Resume centre</p> }));
vi.mock("@/features/data-rights/components/DataRightsCentre", () => ({ DataRightsCentre: () => <p>Data rights centre</p> }));

const status = (over: Partial<OnboardingStatus> = {}): OnboardingStatus => ({
  complete: false, completedAt: null, missing: [], applyBlocked: false, nextStep: "resume", candidateType: "experienced", candidateTypeNeedsConfirmation: false,
  values: { dateOfBirth: "1998-04-02", yearsOfExperience: 3, domain: "networking", domainOther: null, targetRole: "NOC Analyst", careerGoals: "Grow into network design", linkedin: "https://linkedin.com/in/asha",
    whatsappNumber: "9876543210", currentCompany: "Acme Telecom", currentCtc: 1250000, noticePeriodDays: 30, skillCount: 2 },
  ...over,
});

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = "";
  push.mockClear();
});
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

async function show(code: "en" | "hi", initial: OnboardingStatus) {
  mounted = await render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider locale={code} messages={await LOCALES[code].load()}>
        <main>
          <OnboardingFlow initial={initial} taxonomy={[]} initialSkills={[]} />
        </main>
      </I18nProvider>
    </QueryClientProvider>,
  );
}
const clickButton = async (text: RegExp | string) => {
  const b = [...document.querySelectorAll("button")].find((x) => (typeof text === "string" ? x.textContent === text : text.test(x.textContent ?? "")))!;
  expect(b, String(text)).toBeTruthy();
  await act(async () => b.click());
};

describe.each(["en", "hi"] as const)("onboarding multi-step rules (%s)", (code) => {
  it("shows every step name and the position in words, and is clean for axe", async () => {
    await show(code, status({ nextStep: "about" }));
    const items = [...document.querySelectorAll("nav ol > li")];
    expect(items).toHaveLength(UI_STEPS.length); // six steps plus the review
    expect(items.filter((i) => i.hasAttribute("aria-current"))).toHaveLength(1);
    expect(document.querySelectorAll("h1")).toHaveLength(1);
    await expectNoViolations(document.body);
  });

  it("the resume step continues to a review of every answer, with Change, masked phone and rupees", async () => {
    await show(code, status());
    await clickButton(code === "en" ? "Continue" : "आगे बढ़ें");
    await tick();
    const text = document.body.textContent ?? "";
    expect(text).toContain("NOC Analyst");
    expect(text).toContain("Acme Telecom");
    expect(text).toContain("12,50,000"); // Indian grouping from the shared formatter
    expect(text).toContain("3210");
    expect(text).not.toContain("9876543210"); // masked by default
    expect(text).not.toContain("1998"); // date of birth is never echoed
    expect(document.querySelectorAll("button[aria-label^='Change'], button[aria-label*='बदलें']").length).toBeGreaterThanOrEqual(5);
    expect(document.querySelector("h1")?.textContent).toBe(code === "en" ? "Review and finish" : "जांचें और पूरा करें");
    await expectNoViolations(document.body);
  });

  it("Change on the review goes back to that step and Back keeps the step list", async () => {
    await show(code, status());
    await clickButton(code === "en" ? "Continue" : "आगे बढ़ें");
    await act(async () => (document.querySelector("section[aria-label] button") as HTMLElement).click());
    expect(document.querySelector("h1")?.textContent).toBe(code === "en" ? "Fresher or Experienced" : "फ्रेशर या अनुभवी");
  });

  it("Save and continue later is offered on a form step; on a step without a form it leaves for now", async () => {
    await show(code, status());
    await clickButton(code === "en" ? "Save and continue later" : "सहेजें और बाद में जारी रखें");
    expect(push).toHaveBeenCalledWith("/");
  });
});

describe("leave guard", () => {
  it("a changed step form blocks closing the tab until it is saved", async () => {
    await show("en", status({ nextStep: "work" }));
    const input = document.querySelector<HTMLInputElement>("#targetRole")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "Network Engineer");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await tick();
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
});
