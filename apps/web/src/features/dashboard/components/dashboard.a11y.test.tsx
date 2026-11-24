// @vitest-environment jsdom
// SCR-004 content and axe checks, every state (DES-001): success, a part failed, empty activity, an existing member's
// unconfirmed proposal. Contrast is covered by the route scan in a real browser.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildProfileSummary, type MemberFacts, type NotificationListResponse } from "@packetpulse/types";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { DashboardView, type DashboardViewProps } from "./DashboardView";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard", useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const facts = (over: Partial<MemberFacts> = {}): MemberFacts => ({
  firstName: "Asha", lastName: "Test", emailVerified: true, candidateType: "fresher", candidateTypeConfirmed: true,
  dateOfBirth: "2000-01-01", yearsOfExperience: 0, domain: "networking", domainOther: null, targetRole: "Network Engineer",
  careerGoals: null, bio: null, skillCount: 1, linkedin: "https://www.linkedin.com/in/asha-test", whatsappNumber: "+919876543210",
  currentCompany: null, currentCtc: null, noticePeriodDays: null, resume: { hasCurrent: false, ready: false, pendingSuggestions: 0 },
  ...over,
});
const notes = (n: number): NotificationListResponse =>
  ({ items: Array.from({ length: n }, (_, i) => ({ id: `n${i}`, type: "approval", payload: { approved: true }, readAt: i ? "2026-11-20T00:00:00Z" : null, createdAt: "2026-11-21T10:00:00Z" })), unreadCount: n ? 1 : 0, page: 1, pageSize: 5, total: n }) as unknown as NotificationListResponse;
const props = (over: Partial<DashboardViewProps> = {}): DashboardViewProps => ({
  firstName: "Asha", isApproved: true, summary: buildProfileSummary(facts()), certificateCount: 0,
  reputation: { userId: "u", points: 0, level: "New", acceptedAnswers: 0 }, activity: { threadsAsked: 0, repliesGiven: 0, acceptedAnswers: 0 }, notifications: notes(2), ...over,
});

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
});
const show = async (p: DashboardViewProps) => {
  mounted = await render(
    <QueryClientProvider client={new QueryClient()}>
      <main data-theme="grove">
        <DashboardView {...p} />
      </main>
    </QueryClientProvider>,
  );
  return mounted.container;
};

describe("Dashboard (SCR-004)", () => {
  it("success: one H1, seven loop stages, a next step, completeness and readiness apart, the no-guarantee sentence", async () => {
    const c = await show(props());
    expect(c.querySelectorAll("h1")).toHaveLength(1);
    expect(c.querySelector("h1")?.textContent).toBe("Welcome, Asha");
    expect(c.querySelectorAll("[data-stage]")).toHaveLength(7);
    expect(c.querySelector('[data-stage="practice"]')?.textContent).toContain("Not available yet");
    expect(c.textContent).toContain("Your next step");
    expect(c.textContent).toContain("Profile completeness");
    expect(c.textContent).toContain("Recruiter readiness");
    expect(c.textContent).toContain("Recruiter readiness is not a promise or a guarantee of a job.");
    expect(c.textContent).toContain("Getting started");
    // no 1.x site totals
    expect(c.textContent).not.toMatch(/Forum Threads|Online Now|Network Snapshot|Simulated/);
    await expectNoViolations();
  });

  it("has exactly one primary action in the page body (DES-008): the next-step button", async () => {
    const c = await show(props());
    const card = c.querySelector('[aria-labelledby="next-step-title"]')!;
    expect(card.querySelectorAll("a.bg-primary")).toHaveLength(1);
    expect(c.querySelectorAll("a.bg-primary")).toHaveLength(1);
  });

  it("missing details: lists what is missing (PRD-003)", async () => {
    const c = await show(props({ summary: buildProfileSummary(facts({ linkedin: null, whatsappNumber: null })) }));
    const list = c.querySelector('[data-testid="missing-items"]')!;
    expect(list.textContent).toContain("LinkedIn profile");
    expect(list.textContent).toContain("WhatsApp number");
    await expectNoViolations();
  });

  it("an existing member with an unconfirmed proposal sees the Fresher/Experienced confirmation (G5, F3)", async () => {
    const c = await show(props({ summary: buildProfileSummary(facts({ candidateTypeConfirmed: false })) }));
    expect(c.querySelector("#confirm-type")?.textContent).toContain("Please confirm that you are Fresher");
    await expectNoViolations();
  });

  it("a confirmed member does not see it", async () => {
    const c = await show(props());
    expect(c.querySelector("#confirm-type")).toBeNull();
  });

  it("errors: every failed part shows a message and a retry, and the loop still renders", async () => {
    const c = await show(props({ summary: null, certificateCount: null, reputation: null, activity: null, notifications: null }));
    expect(c.textContent).toContain("We could not load your next step.");
    expect(c.textContent).toContain("We could not load your profile summary.");
    expect(c.textContent).toContain("We could not load your activity.");
    expect(c.querySelectorAll('[role="alert"] button').length).toBeGreaterThanOrEqual(3);
    expect(c.querySelectorAll("[data-stage]")).toHaveLength(7);
    expect(c.querySelector('[data-stage="prove"]')?.textContent).toContain("Could not load");
    await expectNoViolations();
  });

  it("empty activity: says why and offers one action", async () => {
    const c = await show(props({ notifications: notes(0) }));
    expect(c.textContent).toContain("No activity yet.");
    expect(c.querySelector('a[href="/forums"]')).not.toBeNull();
    await expectNoViolations();
  });

  it("shows the notification entry with the unread count", async () => {
    const c = await show(props());
    const link = c.querySelector('a[href="/notifications"]')!;
    expect(link.textContent).toContain("1 unread");
  });
});
