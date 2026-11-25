"use client";

import { Check } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { useT } from "@/shared/i18n";

// Multi-step flows (DES-012, Document 2 section 10): "Step indicator with step names; save and continue
// later; a Back button that keeps entries; the final step shows a review before submit."
// This file holds the indicator (Stepper), the button row (StepActions) and the final review list
// (ReviewList). The flow keeps its entries in one form state, so Back never clears anything.

export interface StepperStep {
  id: string;
  /** The step's name, always visible. */
  label: string;
}

export interface StepperProps {
  steps: StepperStep[];
  /** Zero-based index of the current step. */
  current: number;
  /** Lets a person return to a completed step. The entries are kept because the flow owns the state. */
  onStepSelect?: (index: number) => void;
  className?: string;
}

/**
 * Step indicator: an ordered list with every step's name. The state of each step is in words (Completed,
 * Current step, Not started yet) and a glyph, never colour alone. The current step has aria-current="step".
 */
export function Stepper({ steps, current, onStepSelect, className }: StepperProps) {
  const t = useT();
  return (
    <nav aria-label={t("ui.stepper.progress")} className={className}>
      <p className="mb-2 text-small text-text-secondary tabular-nums">
        {t("ui.stepper.stepOf", { current: Math.min(current + 1, steps.length), total: steps.length })}: <span className="font-medium text-text">{steps[current]?.label}</span>
      </p>
      {/* Phones: a progress bar and the line above; the full step list stays in the page for assistive technology. */}
      <div aria-hidden="true" className="mb-2 flex gap-1 sm:hidden">
        {steps.map((step, i) => (
          <span key={step.id} className={cn("h-1.5 flex-1 rounded-grove-pill", i <= current ? "module-progress" : "bg-grove-subtle")} />
        ))}
      </div>
      <ol className="flex flex-wrap gap-x-2 gap-y-2 max-sm:sr-only lg:flex-nowrap">
        {steps.map((step, i) => {
          const done = i < current;
          const active = i === current;
          const state = done ? t("ui.stepper.completed") : active ? t("ui.stepper.current") : t("ui.stepper.upcoming");
          const body = (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  "grid h-7 w-7 shrink-0 place-items-center rounded-full border text-xs font-semibold tabular-nums",
                  done && "module-progress border-transparent",
                  active && "border-module bg-module-soft text-module",
                  !done && !active && "border-control bg-surface text-text-secondary",
                )}
              >
                {done ? <Check className="h-4 w-4" strokeWidth={2.4} /> : i + 1}
              </span>
              <span className="flex min-w-0 flex-col text-left">
                <span className={cn("text-small", active ? "font-semibold text-text" : "text-text-secondary")}>{step.label}</span>
                <span className="text-xs text-text-secondary">{state}</span>
              </span>
            </>
          );
          return (
            <li key={step.id} aria-current={active ? "step" : undefined} className="flex min-w-0 flex-1 basis-[10rem]">
              {done && onStepSelect ? (
                <button
                  type="button"
                  onClick={() => onStepSelect(i)}
                  className="flex min-h-10 w-full items-center gap-2 rounded-grove-control text-left hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus focus-visible:ring-offset-2 [@media(pointer:coarse)]:min-h-11"
                >
                  {body}
                </button>
              ) : (
                <div className="flex min-h-10 w-full items-center gap-2">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export interface StepActionsProps {
  isFirst: boolean;
  isLast: boolean;
  onBack: () => void;
  /** Continue (or Submit on the last step). Omit when `nextType` is "submit" and the buttons sit inside the step's <form>. */
  onNext?: () => void;
  /** Disables Continue. Show the reason nearby (Document 2 section 6: "disabled with a reason shown nearby"). */
  nextDisabled?: boolean;
  /** "submit" makes Continue the form's submit button (so Enter works and validation runs); default "button". */
  nextType?: "button" | "submit";
  /** Save and continue later. Hidden when not given. */
  onSaveLater?: () => void;
  pending?: boolean;
  /** Label for the last step's button; default "Submit". Start with a verb and say the outcome (section 11.1). */
  submitLabel?: string;
  className?: string;
}

/** Back on the left, Save and continue later in the middle, Continue or Submit bottom-right (DES-008: one primary action). */
export function StepActions({ isFirst, isLast, onBack, onNext, nextType = "button", nextDisabled, onSaveLater, pending, submitLabel, className }: StepActionsProps) {
  const t = useT();
  const base =
    "inline-flex min-h-10 items-center justify-center rounded-grove-control px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [@media(pointer:coarse)]:min-h-11";
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-2", className)}>
      <div className="flex flex-wrap items-center gap-2">
        {!isFirst && (
          <button type="button" onClick={onBack} disabled={pending} className={cn(base, "border border-control bg-surface text-text hover:bg-surface-subtle")}>
            {t("ui.stepper.back")}
          </button>
        )}
        {onSaveLater && (
          <button type="button" onClick={onSaveLater} disabled={pending} className={cn(base, "text-primary-text underline underline-offset-4 hover:bg-surface-subtle")}>
            {t("ui.stepper.saveLater")}
          </button>
        )}
      </div>
      <button type={nextType} onClick={nextType === "button" ? onNext : undefined} disabled={pending || nextDisabled} className={cn(base, "bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-pressed")}>
        {pending ? t("ui.stepper.working") : isLast ? (submitLabel ?? t("ui.stepper.submit")) : t("ui.stepper.continue")}
      </button>
    </div>
  );
}

export interface ReviewItem {
  label: string;
  /** Empty values show "Not provided", never a fake zero (section 12). */
  value?: string | number | null;
}

export interface ReviewSection {
  stepId: string;
  title: string;
  items: ReviewItem[];
}

/** The final step's review before submit: every answer by step, with a Change button back to that step. */
export function ReviewList({
  sections,
  onChange,
  headingLevel: Heading = "h2",
  className,
}: {
  sections: ReviewSection[];
  onChange: (stepId: string) => void;
  headingLevel?: "h2" | "h3" | "h4";
  className?: string;
}) {
  const t = useT();
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {sections.map((section) => (
        <section key={section.stepId} aria-label={section.title} className="rounded-grove-card border border-border bg-surface p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <Heading className="text-card-title">{section.title}</Heading>
            <button
              type="button"
              onClick={() => onChange(section.stepId)}
              aria-label={t("ui.stepper.changeSection", { section: section.title })}
              className="min-h-10 rounded-grove-control px-2 text-small font-medium text-primary-text underline underline-offset-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus [@media(pointer:coarse)]:min-h-11"
            >
              {t("ui.stepper.change")}
            </button>
          </div>
          <dl className="grid grid-cols-[minmax(0,10rem)_1fr] gap-x-3 gap-y-1.5 text-small">
            {section.items.map((item) => (
              <div key={item.label} className="contents">
                <dt className="text-text-secondary">{item.label}</dt>
                <dd className="min-w-0 [overflow-wrap:anywhere]">
                  {item.value === undefined || item.value === null || item.value === "" ? <span className="text-text-secondary">{t("ui.notProvided")}</span> : item.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
