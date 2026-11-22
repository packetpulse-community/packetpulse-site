// @vitest-environment jsdom
// SCR-034 (Document 3): the attempt flow end to end against a mocked API, plus an axe scan of each page.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import type { AttemptView, QuizAttemptStatus } from "@packetpulse/types";

const push = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh, replace: vi.fn(), prefetch: vi.fn() }), usePathname: () => "/quizzes/q1" }));
vi.mock("next/link", () => ({
  default: ({ href, children, prefetch: _p, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const api = vi.hoisted(() => ({
  startAttempt: vi.fn(),
  getAttempt: vi.fn(),
  saveAnswer: vi.fn(),
  submitAttempt: vi.fn(),
}));
vi.mock("../api/quizzes.api", () => ({ quizzesClientApi: api }));

import { QuizAttempt } from "./QuizAttempt";
import { AttemptResultPage } from "./AttemptResultPage";

const quiz = {
  id: "q1",
  title: "Routing basics",
  description: "d",
  category: { id: "c", name: "Networking", slug: "networking" },
  passingScorePct: 70,
  timeLimitSeconds: 1800,
  maxAttempts: 3,
  attemptWindowDays: 90,
  retakeGapSeconds: 604800,
  validityMonths: 24,
  questionsPerAttempt: null,
  level: "beginner" as const,
  version: 1,
  visibility: "listed" as const,
  expiresAt: null,
  archivedAt: null,
  isPublished: true,
  questionCount: 3,
};
const status: QuizAttemptStatus = {
  serverNow: new Date().toISOString(),
  maxAttempts: 3,
  attemptsUsed: 0,
  attemptsRemaining: 3,
  canStart: true,
  blockedReason: null,
  nextAttemptAt: null,
  quizExpiresAt: null,
  attemptWindowDays: 90,
  inProgress: null,
};
const questions = [1, 2, 3].map((n) => ({
  id: `q${n}`,
  questionText: `Question text ${n}`,
  questionType: "single_choice" as const,
  options: [
    { id: `q${n}a`, optionText: "Right" },
    { id: `q${n}b`, optionText: "Wrong" },
  ],
}));
const view = (over: Partial<AttemptView> = {}): AttemptView => ({
  id: "att1",
  quizId: "q1",
  status: "in_progress",
  startedAt: new Date().toISOString(),
  deadlineAt: new Date(Date.now() + 1800_000).toISOString(),
  serverNow: new Date().toISOString(),
  extraSeconds: 0,
  questions,
  answers: [],
  result: null,
  ...over,
});
const result = {
  attemptId: "att1",
  scorePct: 33,
  passMarkPct: 70,
  passed: false,
  level: "beginner" as const,
  quizVersion: 1,
  attemptNumber: 1,
  submittedAt: new Date().toISOString(),
  weakTopics: ["Switching"],
  topicScores: [
    { topic: "Switching", correct: 0, total: 2, pct: 0 },
    { topic: "Routing", correct: 1, total: 1, pct: 100 },
  ],
  verificationOutcome: "not_requested" as const,
  certificate: null,
  nextAttemptAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
  attemptsRemaining: 2,
};

let mounted: Rendered | undefined;
const text = () => document.body.textContent ?? "";
const byText = (sel: string, t: string) => [...document.querySelectorAll<HTMLElement>(sel)].find((e) => e.textContent?.includes(t));
const click = async (el: Element | undefined | null) => {
  if (!el) throw new Error("element not found");
  await act(async () => {
    (el as HTMLElement).click();
  });
};
const wait = (ms: number) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));

beforeEach(() => {
  api.startAttempt.mockResolvedValue({ id: "att1", deadlineAt: view().deadlineAt, serverNow: new Date().toISOString(), startedAt: new Date().toISOString() });
  api.getAttempt.mockResolvedValue(view());
  api.saveAnswer.mockImplementation(async (_q: string, _a: string, questionId: string, body: { selectedOptionIds: string[]; flagged?: boolean; revision: number }) => ({ questionId, ...body, saved: true }));
  api.submitAttempt.mockResolvedValue({ result, scorePct: 33, passed: false, certificate: null, attempt: {} });
});
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

describe("SCR-034 instructions", () => {
  it("shows time, attempts left, pass mark and validity, and needs the honesty tick before Start", async () => {
    mounted = await render(<QuizAttempt quiz={quiz} status={status} initial={null} />);
    const t = text();
    expect(t).toContain("30 minutes");
    expect(t).toContain("3 left (3 attempts in any 90 days)");
    expect(t).toContain("70%");
    expect(t).toContain("24 months");
    expect(t).toContain("7 days after a failed attempt");
    const start = byText("button", "Start") as HTMLButtonElement;
    expect(start.disabled).toBe(true);
    await click(document.querySelector('input[type="checkbox"]'));
    expect(start.disabled).toBe(false);
    await expectNoViolations();
  });

  it("shows the next available date when locked, and cannot start", async () => {
    const next = new Date(Date.now() + 3 * 86400_000).toISOString();
    mounted = await render(<QuizAttempt quiz={quiz} status={{ ...status, canStart: false, blockedReason: "retake_gap", nextAttemptAt: next }} initial={null} />);
    expect(document.querySelector('[data-testid="locked"]')?.textContent).toContain("Next available");
    expect((byText("button", "Start") as HTMLButtonElement).disabled).toBe(true);
    await expectNoViolations();
  });
});

describe("SCR-034 question view, autosave and review", () => {
  async function started() {
    mounted = await render(<QuizAttempt quiz={quiz} status={status} initial={null} />);
    await click(document.querySelector('input[type="checkbox"]'));
    await click(byText("button", "Start"));
    await wait(10);
  }

  it("starts with the honesty acceptance, shows 'Question 1 of 3', a timer and a navigator", async () => {
    await started();
    expect(api.startAttempt).toHaveBeenCalledWith("q1", true);
    expect(text()).toContain("Question 1 of 3");
    expect(document.querySelector('[role="timer"]')).not.toBeNull();
    expect(document.querySelectorAll('nav[aria-label="Question navigator"] button')).toHaveLength(3);
    await expectNoViolations();
  });

  it("autosaves every answer, with a rising revision, and flags", async () => {
    await started();
    await click(document.querySelector('input[type="radio"]'));
    await wait(400);
    expect(api.saveAnswer).toHaveBeenCalledWith("q1", "att1", "q1", { selectedOptionIds: ["q1a"], flagged: false, revision: 1 });
    await click(document.querySelectorAll('input[type="radio"]')[1]);
    await click(byText("button", "Flag for review"));
    await wait(400);
    expect(api.saveAnswer).toHaveBeenLastCalledWith("q1", "att1", "q1", { selectedOptionIds: ["q1b"], flagged: true, revision: 3 });
    expect(document.querySelector('[data-testid="save-status"]')?.textContent).toBe("All answers saved");
  });

  it("keeps entries when moving Previous and Next", async () => {
    await started();
    await click(document.querySelector('input[type="radio"]'));
    await click(byText("button", "Next"));
    expect(text()).toContain("Question 2 of 3");
    await click(byText("button", "Previous"));
    expect((document.querySelector('input[type="radio"]') as HTMLInputElement).checked).toBe(true);
  });

  it("says 'Not saved yet' and keeps trying when a save fails", async () => {
    await started();
    api.saveAnswer.mockRejectedValueOnce(new Error("offline"));
    await click(document.querySelector('input[type="radio"]'));
    await wait(400);
    expect(document.querySelector('[data-testid="save-status"]')?.textContent).toContain("Not saved yet");
  });

  it("lists unanswered and flagged items on review, and asks before submitting with unanswered questions", async () => {
    await started();
    await click(document.querySelector('input[type="radio"]'));
    await click(byText("button", "Flag for review"));
    await click(byText("button", "Go to review"));
    await wait(10);
    expect(document.querySelector('[data-testid="review-summary"]')?.textContent).toContain("1 of 3 questions answered");
    expect(text()).toContain("Not answered (2)");
    expect(text()).toContain("Flagged for review (1)");
    await expectNoViolations();
    await click(byText("button", "Submit answers"));
    await wait(10);
    expect(text()).toContain("Submit with 2 questions unanswered?");
    expect(text()).toContain("You cannot change answers after submitting.");
    expect(api.submitAttempt).not.toHaveBeenCalled();
    await click(byText("button", "Keep working"));
    expect(api.submitAttempt).not.toHaveBeenCalled();
    await click(byText("button", "Submit answers"));
    await wait(10);
    await click(byText("button", "Submit now"));
    await wait(10);
    expect(api.submitAttempt).toHaveBeenCalledWith("q1", "att1");
    expect(document.querySelector('[data-testid="result"]')).not.toBeNull();
  });
});

describe("SCR-034 resume and result", () => {
  it("a reload resumes the same attempt with the saved answers, straight into the questions", async () => {
    const initial = view({ answers: [{ questionId: "q1", selectedOptionIds: ["q1b"], flagged: true, revision: 4 }] });
    const running: QuizAttemptStatus = { ...status, inProgress: { id: "att1", startedAt: initial.startedAt, deadlineAt: initial.deadlineAt } };
    mounted = await render(<QuizAttempt quiz={quiz} status={running} initial={initial} />);
    expect(text()).toContain("Question 1 of 3");
    expect((document.querySelectorAll('input[type="radio"]')[1] as HTMLInputElement).checked).toBe(true);
    expect(byText("button", "Flagged for review")).toBeDefined();
    expect(api.startAttempt).not.toHaveBeenCalled();
  });

  it("the result shows score, pass or not, level, weak topics and the next step, never the correct answers", async () => {
    mounted = await render(<AttemptResultPage result={result} />);
    const t = text();
    expect(t).toContain("Not passed this time");
    expect(t).toContain("33%");
    expect(t).toContain("Beginner");
    expect(document.querySelector('[data-testid="weak-topics"]')?.textContent).toBe("Switching");
    expect(document.querySelector('[data-testid="next-step"]')?.textContent).toContain("Next available");
    expect(t).toContain("Correct answers are not shown");
    await expectNoViolations();
  });

  it("a pass says the certificate and that a verified label needs an evidence review", async () => {
    mounted = await render(
      <AttemptResultPage result={{ ...result, passed: true, scorePct: 90, weakTopics: [], certificate: { id: "c", certificateNumber: "PP-1", expiresAt: new Date(Date.now() + 700 * 86400_000).toISOString() } }} />,
    );
    expect(text()).toContain("You passed");
    expect(text()).toContain("PP-1");
    expect(text()).toContain("evidence review");
  });
});
