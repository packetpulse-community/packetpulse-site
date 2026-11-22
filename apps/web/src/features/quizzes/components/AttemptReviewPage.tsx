"use client";

import { useState } from "react";
import type { AttemptQuestion } from "@packetpulse/types";
import { Alert } from "@/shared/ui/primitives/Alert";
import { Dialog } from "@/shared/ui/primitives/Dialog";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { cn } from "@/shared/utils/cn";
import { KEEP_WORKING, SUBMIT_NOW, SUBMIT_WARNING, summarise, unansweredTitle, type AnswerMap } from "../api/attempt-logic";

// Step 3 of SCR-034: "review page listing unanswered and flagged items". Submitting with unanswered
// questions asks first, with the Document 3 sample copy; nothing can be changed after submitting.
export function AttemptReviewPage({
  questions,
  answers,
  onGoTo,
  onSubmit,
  submitting,
  error,
}: {
  questions: AttemptQuestion[];
  answers: AnswerMap;
  onGoTo: (index: number) => void;
  onSubmit: () => void;
  submitting: boolean;
  error: string | null;
}) {
  const [confirming, setConfirming] = useState(false);
  const summary = summarise(questions.map((q) => q.id), answers);
  const btn = "min-h-10 [@media(pointer:coarse)]:min-h-11";

  const list = (title: string, positions: number[], empty: string) => (
    <div>
      <h3 className="text-small font-medium">
        {title} ({positions.length})
      </h3>
      {positions.length === 0 ? (
        <p className="mt-1 text-small text-text-secondary">{empty}</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-2">
          {positions.map((i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => onGoTo(i)}
                aria-label={`Go to question ${i + 1}`}
                className={cn(buttonVariants({ variant: "outline" }), "min-h-10 min-w-10 px-3 tabular-nums [@media(pointer:coarse)]:min-h-11")}
              >
                {i + 1}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <section aria-labelledby="review-heading" className="flex flex-col gap-4 rounded-grove-card border border-border bg-surface p-4 text-text sm:p-6">
      <h2 id="review-heading" tabIndex={-1} className="text-card-title">
        Review your answers
      </h2>
      <p className="text-small text-text-secondary" data-testid="review-summary">
        {summary.answered} of {summary.total} questions answered. {SUBMIT_WARNING}
      </p>
      {list("Not answered", summary.unanswered, "Every question has an answer.")}
      {list("Flagged for review", summary.flagged, "No questions are flagged.")}

      {error && <Alert variant="grove-danger">{error}</Alert>}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
        <button type="button" onClick={() => onGoTo(Math.max(0, summary.unanswered[0] ?? summary.flagged[0] ?? 0))} className={cn(buttonVariants({ variant: "outline" }), btn)}>
          Back to questions
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => (summary.unanswered.length > 0 ? setConfirming(true) : onSubmit())}
          className={cn(buttonVariants({ variant: "default" }), btn)}
        >
          {submitting ? "Submitting…" : "Submit answers"}
        </button>
      </div>

      <Dialog open={confirming} onClose={() => setConfirming(false)} title={unansweredTitle(summary.unanswered.length)} description={SUBMIT_WARNING} destructive>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => setConfirming(false)} className={cn(buttonVariants({ variant: "outline" }), btn)}>
            {KEEP_WORKING}
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirming(false);
              onSubmit();
            }}
            className={cn(buttonVariants({ variant: "default" }), btn)}
          >
            {SUBMIT_NOW}
          </button>
        </div>
      </Dialog>
    </section>
  );
}
