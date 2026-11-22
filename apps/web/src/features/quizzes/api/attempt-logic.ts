import { ASSESSMENT_RULES } from "@packetpulse/types";

// Pure rules behind the assessment attempt screen (SCR-034). Kept out of the components so each
// number and sentence can be tested against Document 3 and Document 1 section 10.2.

export const ATTEMPT_STEPS = [
  { id: "instructions", label: "Instructions" },
  { id: "questions", label: "Questions" },
  { id: "review", label: "Review" },
  { id: "result", label: "Result" },
] as const;
export type AttemptPhase = (typeof ATTEMPT_STEPS)[number]["id"];

export function phaseIndex(phase: AttemptPhase): number {
  return ATTEMPT_STEPS.findIndex((s) => s.id === phase);
}

// "The timer is announced to assistive technology at 10 minutes and 1 minute, not every second."
// Called on every tick with the previous and the new remaining seconds; returns the sentence to
// announce when a threshold was just crossed, otherwise null. Nothing is announced when the page
// loads already below a threshold, and a long gap (a throttled background tab) announces once, for
// the lowest threshold passed.
export function announcementFor(previous: number | null, now: number): string | null {
  if (previous === null) return null;
  let crossed: number | null = null;
  for (const at of ASSESSMENT_RULES.timerAnnounceAtSeconds) {
    if (previous > at && now <= at && (crossed === null || at < crossed)) crossed = at;
  }
  if (crossed === null) return null;
  return crossed >= 120 ? `${Math.round(crossed / 60)} minutes left.` : `${Math.round(crossed / 60)} minute left.`;
}

export interface AnswerState {
  selected: string[];
  flagged: boolean;
  revision: number;
}
export type AnswerMap = Record<string, AnswerState>;

export interface ReviewSummary {
  total: number;
  answered: number;
  /** Zero-based positions of the questions with no answer. */
  unanswered: number[];
  /** Zero-based positions of the questions flagged for review. */
  flagged: number[];
}

export function summarise(questionIds: string[], answers: AnswerMap): ReviewSummary {
  const unanswered: number[] = [];
  const flagged: number[] = [];
  questionIds.forEach((id, i) => {
    const a = answers[id];
    if (!a || a.selected.length === 0) unanswered.push(i);
    if (a?.flagged) flagged.push(i);
  });
  return { total: questionIds.length, answered: questionIds.length - unanswered.length, unanswered, flagged };
}

export type NavigatorState = "answered" | "unanswered" | "flagged";
export function navigatorState(a: AnswerState | undefined): NavigatorState {
  if (a?.flagged) return "flagged";
  return a && a.selected.length > 0 ? "answered" : "unanswered";
}

// Document 3, SCR-034 sample copy: "Submit with 3 questions unanswered? You cannot change answers
// after submitting. Buttons: Submit now, Keep working".
export function unansweredTitle(count: number): string {
  return `Submit with ${count} ${count === 1 ? "question" : "questions"} unanswered?`;
}
export const SUBMIT_WARNING = "You cannot change answers after submitting.";
export const SUBMIT_NOW = "Submit now";
export const KEEP_WORKING = "Keep working";

export function formatDuration(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const parts: string[] = [];
  if (d) parts.push(`${d} ${d === 1 ? "day" : "days"}`);
  if (h) parts.push(`${h} ${h === 1 ? "hour" : "hours"}`);
  if (m) parts.push(`${m} ${m === 1 ? "minute" : "minutes"}`);
  if (s && !h && !d) parts.push(`${s} ${s === 1 ? "second" : "seconds"}`);
  return parts.join(" ") || "0 seconds";
}

export function attemptsText(maxAttempts: number | null, windowDays: number | null, remaining: number | null): string {
  if (maxAttempts === null) return "Unlimited attempts";
  const rule = windowDays ? `${maxAttempts} attempts in any ${windowDays} days` : `${maxAttempts} attempts in total`;
  return remaining === null ? rule : `${remaining} left (${rule})`;
}

export function validityText(months: number | null): string {
  if (!months) return "Does not expire";
  if (months % 12 === 0) {
    const years = months / 12;
    return `${months} months (${years} ${years === 1 ? "year" : "years"}), renewed by taking it again`;
  }
  return `${months} ${months === 1 ? "month" : "months"}, renewed by taking it again`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export type SaveState = "idle" | "saving" | "saved" | "error";
export function saveStatusText(state: SaveState): string {
  switch (state) {
    case "saving":
      return "Saving…";
    case "saved":
      return "All answers saved";
    case "error":
      return "Not saved yet. We will try again.";
    default:
      return "Answers save as you go";
  }
}

export const LEVEL_LABELS = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" } as const;
