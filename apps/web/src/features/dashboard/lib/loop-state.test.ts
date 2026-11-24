import { describe, expect, it } from "vitest";
import { buildProfileSummary, type MemberFacts } from "@packetpulse/types";
import { computeLoop, gettingStarted, nextStep } from "./loop-state";
import { LOOP_STAGES } from "./loop-stages";

const facts = (over: Partial<MemberFacts> = {}): MemberFacts => ({
  firstName: "Asha", lastName: "Test", emailVerified: true, candidateType: "fresher", candidateTypeConfirmed: true,
  dateOfBirth: "2000-01-01", yearsOfExperience: 0, domain: "networking", domainOther: null, targetRole: "Network Engineer",
  careerGoals: null, bio: null, skillCount: 1, linkedin: "https://www.linkedin.com/in/asha-test", whatsappNumber: "+919876543210",
  currentCompany: null, currentCtc: null, noticePeriodDays: null, resume: { hasCurrent: false, ready: false, pendingSuggestions: 0 },
  ...over,
});
const none = { threadsAsked: 0, repliesGiven: 0, acceptedAnswers: 0 };
const rep = (points = 0, acceptedAnswers = 0) => ({ userId: "u", points, level: "New" as const, acceptedAnswers });

describe("the loop (DEC-001, SCR-004)", () => {
  it("has the seven stages in the document's order", () => {
    expect(LOOP_STAGES.map((s) => s.label)).toEqual(["Learn", "Practice", "Prove", "Verify", "Connect", "Get hired", "Grow"]);
  });

  it("never shows progress for a feature that is not built: practice, verify, get hired and grow are 'Not available yet'", () => {
    for (const input of [
      { summary: buildProfileSummary(facts()), certificateCount: 3, reputation: rep(500, 9), activity: none },
      { summary: null, certificateCount: null, reputation: null, activity: null },
    ]) {
      const byId = Object.fromEntries(computeLoop(input).map((s) => [s.id, s]));
      for (const id of ["practice", "verify", "get-hired", "grow"]) {
        expect(byId[id]!.state).toBe("unavailable");
        expect(byId[id]!.stateLabel).toBe("Not available yet");
      }
    }
  });

  it("takes Prove from certificates and Connect from forum reputation, and says so when a call failed", () => {
    const s = buildProfileSummary(facts());
    const get = (certificateCount: number | null, reputation: ReturnType<typeof rep> | null) => Object.fromEntries(computeLoop({ summary: s, certificateCount, reputation, activity: null }).map((x) => [x.id, x]));
    expect(get(0, rep()).prove!.state).toBe("not-started");
    expect(get(2, rep()).prove!.state).toBe("done");
    expect(get(2, rep()).prove!.detail).toContain("2 certificates");
    expect(get(0, rep()).connect!.state).toBe("not-started");
    expect(get(0, rep(15, 1)).connect!.state).toBe("done");
    expect(get(null, null).prove!.state).toBe("error");
    expect(get(null, null).connect!.state).toBe("error");
  });

  it("Learn is open but not tracked: no tick, no percentage", () => {
    const learn = computeLoop({ summary: null, certificateCount: 0, reputation: null, activity: null }).find((s) => s.id === "learn")!;
    expect(learn.state).toBe("open");
    expect(learn.stateLabel).toBe("Open now");
    expect(learn.detail).toContain("not tracked");
  });
});

describe("next step (PRD-003, DES-009)", () => {
  it("is the missing-items list first: a member with details missing is pointed at them", () => {
    const summary = buildProfileSummary(facts({ linkedin: null, whatsappNumber: null }));
    const step = nextStep({ summary, certificateCount: 0, reputation: rep(), activity: none })!;
    expect(step.kind).toBe("missing");
    expect(step.body).toContain("2 required details are missing");
    expect(step.action.href).toBe("/profile");
  });

  it("points an existing member with an unconfirmed Fresher/Experienced proposal at the confirmation on this page", () => {
    const summary = buildProfileSummary(facts({ candidateTypeConfirmed: false }));
    expect(summary.candidateTypeNeedsConfirmation).toBe(true);
    const step = nextStep({ summary, certificateCount: 0, reputation: rep(), activity: none })!;
    expect(step.kind).toBe("missing");
    expect(step.action).toEqual({ label: "Confirm Fresher or Experienced", href: "#confirm-type" });
  });

  it("then offers the first actions (assessment, question, skill) with one primary and the rest as alternatives", () => {
    const summary = buildProfileSummary(facts({ skillCount: 1 }));
    const step = nextStep({ summary, certificateCount: 0, reputation: rep(), activity: none })!;
    expect(step.kind).toBe("first-action");
    expect(step.action.label).toBe("Take an assessment");
    expect(step.alternatives.map((a) => a.label)).toEqual(["Ask a question"]);
  });

  it("is null when the summary could not be loaded (the page then shows an error with a retry)", () => {
    expect(nextStep({ summary: null, certificateCount: 0, reputation: null, activity: null })).toBeNull();
  });
});

describe("getting-started list", () => {
  it("marks only what the data proves, and 'not tracked' where it cannot tell", () => {
    const items = gettingStarted({ summary: buildProfileSummary(facts()), certificateCount: 0, reputation: rep(), activity: none });
    const by = Object.fromEntries(items.map((i) => [i.id, i.done]));
    expect(by).toMatchObject({ type: true, details: true, skill: true, resume: false, assessment: false, forum: false });
    // The forum call failed: unknown, not missed.
    const unknown = gettingStarted({ summary: buildProfileSummary(facts()), certificateCount: 0, reputation: null, activity: null });
    expect(unknown.find((i) => i.id === "forum")).toMatchObject({ done: null, note: "Could not load" });
  });
  it("marks the forum step done once the reputation shows a contribution", () => {
    const items = gettingStarted({ summary: buildProfileSummary(facts()), certificateCount: 1, reputation: rep(2, 0), activity: none });
    expect(items.find((i) => i.id === "forum")!.done).toBe(true);
    expect(items.find((i) => i.id === "assessment")!.done).toBe(true);
  });

  it("counts a question asked or an answer given for Connect and the checklist, without any reputation (F14)", () => {
    const s = buildProfileSummary(facts());
    const connect = (activity: typeof none | null, reputation = rep()) => computeLoop({ summary: s, certificateCount: 0, reputation, activity }).find((x) => x.id === "connect")!;
    expect(connect(none).state).toBe("not-started");
    expect(connect({ threadsAsked: 2, repliesGiven: 0, acceptedAnswers: 0 })).toMatchObject({ state: "done" });
    expect(connect({ threadsAsked: 2, repliesGiven: 0, acceptedAnswers: 0 }).detail).toContain("2 questions asked, 0 answers given");
    expect(connect({ threadsAsked: 0, repliesGiven: 1, acceptedAnswers: 0 }).detail).toContain("1 answer given");
    // The counts failed but reputation loaded: reputation still counts. Both failed: an error.
    expect(connect(null, rep(15, 1)).state).toBe("done");
    expect(connect(null, null as never).state).toBe("error");
    const items = gettingStarted({ summary: s, certificateCount: 0, reputation: rep(), activity: { threadsAsked: 1, repliesGiven: 0, acceptedAnswers: 0 } });
    expect(items.find((i) => i.id === "forum")!.done).toBe(true);
    // The next step no longer suggests asking a question to someone who has asked one.
    const step = nextStep({ summary: s, certificateCount: 0, reputation: rep(), activity: { threadsAsked: 1, repliesGiven: 0, acceptedAnswers: 0 } })!;
    expect([step.action, ...step.alternatives].map((a) => a.label)).not.toContain("Ask a question");
  });
});
