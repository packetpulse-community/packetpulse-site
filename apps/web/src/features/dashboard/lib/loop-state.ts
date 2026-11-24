import type { ForumMyActivity, ForumReputation, ProfileSummary } from "@packetpulse/types";
import { LOOP_STAGES, type LoopStageId } from "./loop-stages";

// What the member's loop looks like, from data that exists TODAY and nothing else (SCR-004, G5):
// the profile summary (required details, skills, resume), quizzes and certificates, forum reputation and the member's own forum counts.
// A stage whose feature is not built is "unavailable": it never shows progress, a percentage or a tick.
//
// Applied best suggestion, awaiting owner review: what counts as "done" for each stage below.

export type LoopState = "done" | "not-started" | "open" | "unavailable" | "error";

export interface LoopStageStatus {
  id: LoopStageId;
  state: LoopState;
  /** Plain words for the state, always shown (never colour alone). */
  stateLabel: string;
  /** What the data says, or why it is not available. */
  detail: string;
}

export interface LoopInput {
  summary: ProfileSummary | null;
  /** Number of certificates the member has earned; null when the data could not be loaded. */
  certificateCount: number | null;
  reputation: ForumReputation | null;
  /** The member's own counts (GET /forums/me/activity, F14); null when the call failed. */
  activity: ForumMyActivity | null;
}

/** Asked, answered, or earned reputation: any of these is a contribution to Connect. */
function contributed({ reputation, activity }: Pick<LoopInput, "reputation" | "activity">): boolean {
  return (activity ? activity.threadsAsked + activity.repliesGiven + activity.acceptedAnswers > 0 : false) || (!!reputation && (reputation.points > 0 || reputation.acceptedAnswers > 0));
}

const STATE_LABEL: Record<LoopState, string> = {
  done: "Done",
  "not-started": "Not started yet",
  open: "Open now",
  unavailable: "Not available yet",
  error: "Could not load",
};

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

export function computeLoop(input: LoopInput): LoopStageStatus[] {
  const { summary, certificateCount, reputation, activity } = input;
  const status = (id: LoopStageId, state: LoopState, detail: string): LoopStageStatus => ({ id, state, stateLabel: STATE_LABEL[state], detail });

  const skillsListed = summary?.completeness.items.find((i) => i.key === "skills")?.done ?? false;
  const detailsMissing = summary ? summary.missing.length : null;

  return LOOP_STAGES.map((def): LoopStageStatus => {
    switch (def.id) {
      case "learn":
        return status("learn", "open", "Guides and recorded sessions are open. Courses are not available yet, and what you read is not tracked.");
      case "prove":
        if (certificateCount === null) return status("prove", "error", "We could not check your assessments just now.");
        return certificateCount > 0
          ? status("prove", "done", `${plural(certificateCount, "certificate", "certificates")} earned from passed assessments.`)
          : status("prove", "not-started", "No passed assessment yet. A pass issues a certificate.");
      case "verify":
        return status(
          "verify",
          "unavailable",
          skillsListed ? "Your listed skills are shown as self declared. Verification is not available yet." : "Verification is not available yet. Add a skill to your profile first.",
        );
      case "connect":
        if (!reputation && !activity) return status("connect", "error", "We could not check your forum activity just now.");
        if (!contributed(input)) return status("connect", "not-started", "No questions asked or answers given yet. Reputation counts accepted and helpful answers, not how much you post.");
        return status(
          "connect",
          "done",
          [
            activity ? `${plural(activity.threadsAsked, "question", "questions")} asked, ${plural(activity.repliesGiven, "answer", "answers")} given.` : null,
            reputation ? `Forum reputation ${reputation.points} (${reputation.level}), ${plural(reputation.acceptedAnswers, "accepted answer", "accepted answers")}.` : null,
          ].filter(Boolean).join(" "),
        );
      case "get-hired":
        return status(
          "get-hired",
          "unavailable",
          detailsMissing === 0
            ? "Jobs are not available yet. Your required details are complete, so you can apply when they open."
            : "Jobs are not available yet. Applying will need your required details to be complete.",
        );
      case "practice":
        return status("practice", "unavailable", "Labs are not available yet.");
      case "grow":
        return status("grow", "unavailable", "Mentoring and new skill paths are not available yet.");
    }
  });
}

// ------------------------------------------------------------------------------- next step

export interface NextStep {
  kind: "missing" | "first-action";
  title: string;
  body: string;
  action: { label: string; href: string };
  /** Other ways to take a first action (secondary links, DES-008: one primary action only). */
  alternatives: { label: string; href: string }[];
}

/** Where a missing required detail is filled in. The Fresher or Experienced choice is confirmed on this page. */
function missingHref(item: string, needsConfirmation: boolean): string {
  return item === "candidateType" && needsConfirmation ? "#confirm-type" : "/profile";
}

const FIRST_ACTIONS = {
  assessment: { label: "Take an assessment", href: "/quizzes" },
  question: { label: "Ask a question", href: "/forums" },
  skill: { label: "Add a skill", href: "/profile" },
} as const;

/**
 * The one next step (DES-009: always show what to do next). First the missing required details, in the order the
 * onboarding flow asks (PRD-003: "the screen lists what is missing"), then the first-action options from WF-001.
 */
export function nextStep(input: LoopInput): NextStep | null {
  const { summary, certificateCount } = input;
  if (!summary) return null;
  if (summary.missing.length > 0) {
    const first = summary.missing[0]!;
    const label = summary.missing.length === 1 ? "1 required detail is missing" : `${summary.missing.length} required details are missing`;
    return {
      kind: "missing",
      title: "Finish your required details",
      body: `${label}. Applying for jobs stays blocked until they are complete; everything else is open now.`,
      action: {
        label: first === "candidateType" && summary.candidateTypeNeedsConfirmation ? "Confirm Fresher or Experienced" : "Complete required details",
        href: missingHref(first, summary.candidateTypeNeedsConfirmation),
      },
      alternatives: [FIRST_ACTIONS.assessment, FIRST_ACTIONS.question],
    };
  }
  const skillsListed = summary.completeness.items.find((i) => i.key === "skills")?.done ?? false;
  const hasContributed = contributed(input);
  const options = [
    ...(certificateCount === 0 ? [FIRST_ACTIONS.assessment] : []),
    ...(!hasContributed ? [FIRST_ACTIONS.question] : []),
    ...(!skillsListed ? [FIRST_ACTIONS.skill] : []),
  ];
  const [primary, ...rest] = options.length > 0 ? options : [{ label: "Browse resources", href: "/resources" }, ];
  return {
    kind: "first-action",
    title: "Take a first step",
    body: "Your required details are complete. Pick one thing to do next; each one moves you along the loop.",
    action: primary!,
    alternatives: rest.length > 0 ? rest : [{ label: "Open the forums", href: "/forums" }],
  };
}

// ------------------------------------------------------------------------------- checklist

export interface ChecklistItem {
  id: string;
  label: string;
  /** null: we cannot tell from the data we have (shown as "Not tracked", never as done or missed). */
  done: boolean | null;
  href: string;
  /** Why it is not tracked, when done is null. */
  note?: string;
}

/** Getting-started list (SCR-004). Every item comes from real data or says it is not tracked. */
export function gettingStarted(input: LoopInput): ChecklistItem[] {
  const { summary, certificateCount, activity } = input;
  const item = (key: string) => summary?.completeness.items.find((i) => i.key === key)?.done ?? false;
  const hasContributed = contributed(input);
  return [
    { id: "type", label: "Confirm Fresher or Experienced", done: summary ? summary.candidateType !== null && !summary.candidateTypeNeedsConfirmation : false, href: "#confirm-type" },
    { id: "details", label: "Complete your required details", done: summary ? summary.missing.length === 0 : false, href: "/profile" },
    { id: "skill", label: "Add a skill", done: item("skills"), href: "/profile" },
    { id: "resume", label: "Upload and review a resume (optional)", done: summary ? summary.readiness.criteria.find((c) => c.key === "resumeReviewed")?.done ?? false : false, href: "/profile/resume" },
    { id: "assessment", label: "Pass an assessment", done: certificateCount === null ? null : certificateCount > 0, href: "/quizzes", note: certificateCount === null ? "Could not load" : undefined },
    {
      id: "forum",
      label: "Ask or answer a question in the forums",
      // Tracked now: asking or answering counts. Only a failed call leaves it unknown.
      done: hasContributed ? true : activity ? false : null,
      href: "/forums",
      note: hasContributed || activity ? undefined : "Could not load",
    },
  ];
}
