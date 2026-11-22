"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { HONESTY_STATEMENT, type QuizAttemptStatus } from "@packetpulse/types";
import { Alert } from "@/shared/ui/primitives/Alert";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { cn } from "@/shared/utils/cn";
import type { QuizForTaking } from "../api/quizzes.api";
import { LEVEL_LABELS, attemptsText, formatDuration, validityText } from "../api/attempt-logic";
import { describeBlock } from "../api/attempt-timer";

// Step 1 of SCR-034: "Instructions page (time, attempts left, pass mark, validity, honesty statement
// tick)". The locked state shows the next available date. "Start" begins the attempt, so the timer
// starts only when the member presses it.
export function AttemptInstructions({
  quiz,
  status,
  onStart,
  starting,
  error,
}: {
  quiz: QuizForTaking;
  status: QuizAttemptStatus;
  onStart: (honestyAccepted: boolean) => void;
  starting: boolean;
  error: string | null;
}) {
  const [accepted, setAccepted] = useState(false);
  const honestyId = useId();
  const blocked = describeBlock(status.blockedReason, status.nextAttemptAt);
  const locked = !status.canStart;
  const rows: { label: string; value: string }[] = [
    { label: "Questions", value: `${quiz.questionCount}` },
    { label: "Time", value: quiz.timeLimitSeconds ? `${formatDuration(quiz.timeLimitSeconds)}, shown on screen once you start` : "No time limit" },
    { label: "Attempts", value: attemptsText(status.maxAttempts, status.attemptWindowDays, status.attemptsRemaining) },
    { label: "Pass mark", value: `${quiz.passingScorePct}%` },
    { label: "Level", value: quiz.level ? LEVEL_LABELS[quiz.level] : "Not set" },
    { label: "Valid for", value: validityText(quiz.validityMonths) },
  ];
  if (quiz.retakeGapSeconds > 0) {
    rows.splice(3, 0, { label: "Retake", value: `${formatDuration(quiz.retakeGapSeconds)} after a failed attempt` });
  }

  return (
    <section aria-labelledby="instructions-heading" className="rounded-grove-card border border-border bg-surface p-4 text-text sm:p-6">
      <h2 id="instructions-heading" className="text-card-title">
        Before you start
      </h2>
      <dl className="mt-4 grid grid-cols-[minmax(0,9rem)_1fr] gap-x-4 gap-y-2 text-small" data-testid="instructions">
        {rows.map((r) => (
          <div key={r.label} className="contents">
            <dt className="text-text-secondary">{r.label}</dt>
            <dd className="min-w-0 [overflow-wrap:anywhere]" data-testid={r.label === "Attempts" ? "attempts-remaining" : undefined}>
              {r.value}
            </dd>
          </div>
        ))}
      </dl>
      <ul className="mt-4 list-disc space-y-1 pl-5 text-small text-text-secondary">
        <li>Your answers are saved as you go. If you reload or come back, you continue the same attempt with the time that is left.</li>
        <li>Only one attempt can run at a time. The timer starts when you press Start and cannot be paused.</li>
        <li>Correct answers are not shown after you submit. You see your score, level and the topics to work on.</li>
      </ul>

      {locked ? (
        <Alert variant="grove-warning" className="mt-4" data-testid="locked">
          <p className="font-medium">This assessment is locked for now</p>
          <p className="text-small">{blocked}</p>
        </Alert>
      ) : (
        <div className="mt-5 flex items-start gap-3 rounded-grove-control border border-border bg-surface-subtle p-3">
          <input
            id={honestyId}
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0"
          />
          <label htmlFor={honestyId} className="text-small">
            <span className="font-medium">Honesty statement.</span> {HONESTY_STATEMENT}
          </label>
        </div>
      )}

      {error && (
        <Alert variant="grove-danger" className="mt-4">
          {error}
        </Alert>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onStart(accepted)}
          disabled={starting || locked || !accepted}
          className={cn(buttonVariants({ variant: "default" }), "min-h-10 [@media(pointer:coarse)]:min-h-11")}
        >
          {starting ? "Starting…" : status.attemptsUsed > 0 ? "Start retake" : "Start"}
        </button>
        <Link href="/quizzes" className={cn(buttonVariants({ variant: "outline" }), "min-h-10 [@media(pointer:coarse)]:min-h-11")}>
          Leave
        </Link>
        {!locked && !accepted && <span className="text-small text-text-secondary">Tick the honesty statement to start.</span>}
      </div>
    </section>
  );
}
