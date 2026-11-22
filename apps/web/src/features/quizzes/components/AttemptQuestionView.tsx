"use client";

import { useEffect, useRef } from "react";
import { Flag } from "lucide-react";
import type { AttemptQuestion } from "@packetpulse/types";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { cn } from "@/shared/utils/cn";
import { navigatorState, saveStatusText, type AnswerMap, type SaveState } from "../api/attempt-logic";

// Step 2 of SCR-034: "question view (Question 4 of 20, visible timer, flag for review, previous,
// next, navigator)". The navigator says answered, unanswered or flagged in words, not by colour only.
export function AttemptQuestionView({
  questions,
  answers,
  index,
  onGo,
  onToggleOption,
  onToggleFlag,
  onReview,
  saveState,
  onLeave,
}: {
  questions: AttemptQuestion[];
  answers: AnswerMap;
  index: number;
  onGo: (index: number) => void;
  onToggleOption: (questionId: string, optionId: string, single: boolean) => void;
  onToggleFlag: (questionId: string) => void;
  onReview: () => void;
  saveState: SaveState;
  onLeave: () => void;
}) {
  const question = questions[index]!;
  const answer = answers[question.id];
  const isLast = index === questions.length - 1;
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    // Move focus to the question heading when the question changes (not on the first render).
    if (first.current) first.current = false;
    else heading.current?.focus();
  }, [index]);

  const single = question.questionType === "single_choice";
  const btn = "min-h-10 [@media(pointer:coarse)]:min-h-11";

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_16rem]">
      <section aria-labelledby="question-heading" className="flex flex-col gap-4 rounded-grove-card border border-border bg-surface p-4 text-text sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="question-heading" ref={heading} tabIndex={-1} className="text-card-title focus:outline-none">
            Question {index + 1} of {questions.length}
          </h2>
          <button
            type="button"
            aria-pressed={!!answer?.flagged}
            onClick={() => onToggleFlag(question.id)}
            className={cn(buttonVariants({ variant: "outline" }), btn, answer?.flagged && "border-module bg-module-soft")}
          >
            <Flag className="h-4 w-4" aria-hidden="true" />
            {answer?.flagged ? "Flagged for review" : "Flag for review"}
          </button>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-body font-medium [overflow-wrap:anywhere]">{question.questionText}</legend>
          {!single && <p className="mb-1 text-small text-text-secondary">Choose all that apply.</p>}
          {question.options.map((option) => {
            const checked = (answer?.selected ?? []).includes(option.id);
            return (
              <label
                key={option.id}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-3 rounded-grove-control border px-3 py-2 text-small",
                  checked ? "border-module bg-module-soft" : "border-border hover:bg-surface-subtle",
                )}
              >
                <input
                  type={single ? "radio" : "checkbox"}
                  name={question.id}
                  checked={checked}
                  onChange={() => onToggleOption(question.id, option.id, single)}
                  className="h-5 w-5 shrink-0"
                />
                <span className="min-w-0 [overflow-wrap:anywhere]">{option.optionText}</span>
              </label>
            );
          })}
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={() => onGo(index - 1)} disabled={index === 0} className={cn(buttonVariants({ variant: "outline" }), btn)}>
            Previous
          </button>
          {isLast ? (
            <button type="button" onClick={onReview} className={cn(buttonVariants({ variant: "default" }), btn)}>
              Review answers
            </button>
          ) : (
            <button type="button" onClick={() => onGo(index + 1)} className={cn(buttonVariants({ variant: "default" }), btn)}>
              Next
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-small text-text-secondary">
          <p role="status" aria-live="polite" data-testid="save-status" className={cn(saveState === "error" && "text-danger")}>
            {saveStatusText(saveState)}
          </p>
          <button type="button" onClick={onLeave} className="min-h-10 rounded-grove-control px-2 text-primary-text underline underline-offset-4 [@media(pointer:coarse)]:min-h-11">
            Save and continue later
          </button>
        </div>
      </section>

      <nav aria-label="Question navigator" className="rounded-grove-card border border-border bg-surface p-4 text-text">
        <p className="mb-2 text-small font-medium">Questions</p>
        <ol className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-4">
          {questions.map((q, i) => {
            const state = navigatorState(answers[q.id]);
            const label = `Question ${i + 1}, ${state === "flagged" ? "flagged for review" : state}${i === index ? ", current" : ""}`;
            return (
              <li key={q.id}>
                <button
                  type="button"
                  onClick={() => onGo(i)}
                  aria-label={label}
                  aria-current={i === index ? "step" : undefined}
                  className={cn(
                    "relative grid min-h-10 w-full place-items-center rounded-grove-control border text-sm font-medium tabular-nums [@media(pointer:coarse)]:min-h-11",
                    state === "answered" && "border-module bg-module-soft",
                    state === "flagged" && "border-warning bg-warning-soft",
                    state === "unanswered" && "border-control bg-surface",
                    i === index && "ring-2 ring-grove-focus ring-offset-1",
                  )}
                >
                  {i + 1}
                  {state === "flagged" && <Flag className="absolute right-0.5 top-0.5 h-3 w-3" aria-hidden="true" />}
                  {state === "answered" && <span aria-hidden="true" className="absolute bottom-0.5 right-1 text-[10px]">✓</span>}
                </button>
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-xs text-text-secondary">✓ answered · flag = marked for review · plain = not answered</p>
      </nav>
    </div>
  );
}
