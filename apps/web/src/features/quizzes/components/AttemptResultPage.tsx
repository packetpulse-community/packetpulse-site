"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { CheckCircle2, CircleAlert } from "lucide-react";
import type { AttemptResult } from "@packetpulse/types";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { cn } from "@/shared/utils/cn";
import { LEVEL_LABELS, formatDate, formatDateTime } from "../api/attempt-logic";

const VERIFICATION_TEXT: Record<AttemptResult["verificationOutcome"], string> = {
  not_requested: "Not requested",
  pending_review: "Waiting for review",
  verified: "Verified",
  declined: "Not verified",
};

// Step 4 of SCR-034: "result page (score, pass or not, level, weak topics, next step)". The correct
// answers are never shown (Document 1 section 10.2, Result screen). A pass does not make a verified
// label: that needs an evidence record and a reviewer (PRD-018), so the page says so.
export function AttemptResultPage({ result }: { result: AttemptResult }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const btn = "min-h-10 [@media(pointer:coarse)]:min-h-11";

  return (
    <section aria-labelledby="result-heading" className="flex flex-col gap-5 rounded-grove-card border border-border bg-surface p-4 text-text sm:p-6" data-testid="result">
      <div className="flex items-start gap-3">
        {result.passed ? (
          <CheckCircle2 className="mt-1 h-6 w-6 shrink-0 text-success" aria-hidden="true" />
        ) : (
          <CircleAlert className="mt-1 h-6 w-6 shrink-0 text-warning" aria-hidden="true" />
        )}
        <div>
          <h2 id="result-heading" ref={heading} tabIndex={-1} className="text-card-title focus:outline-none">
            {result.passed ? "You passed" : "Not passed this time"}
          </h2>
          <p className="text-body">
            Score <strong>{result.scorePct}%</strong>. The pass mark is {result.passMarkPct}%.
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-[minmax(0,9rem)_1fr] gap-x-4 gap-y-1.5 text-small">
        <dt className="text-text-secondary">Level</dt>
        <dd>{result.level ? LEVEL_LABELS[result.level] : "Not set"}</dd>
        <dt className="text-text-secondary">Attempt</dt>
        <dd>Number {result.attemptNumber}</dd>
        <dt className="text-text-secondary">Assessment version</dt>
        <dd>{result.quizVersion}</dd>
        <dt className="text-text-secondary">Date</dt>
        <dd>{formatDate(result.submittedAt)}</dd>
        <dt className="text-text-secondary">Verification</dt>
        <dd>{VERIFICATION_TEXT[result.verificationOutcome]}</dd>
      </dl>

      <div>
        <h3 className="text-small font-medium">Topics to work on</h3>
        {result.weakTopics.length === 0 ? (
          <p className="mt-1 text-small text-text-secondary">No weak topics. Every topic reached the pass mark.</p>
        ) : (
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-small" data-testid="weak-topics">
            {result.weakTopics.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
        {result.topicScores.length > 1 && (
          <ul className="mt-3 space-y-1 text-small text-text-secondary">
            {result.topicScores.map((t) => (
              <li key={t.topic}>
                {t.topic}: {t.correct} of {t.total} correct ({t.pct}%)
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-text-secondary">Correct answers are not shown.</p>
      </div>

      <div data-testid="next-step">
        <h3 className="text-small font-medium">Next step</h3>
        {result.passed ? (
          <div className="mt-1 space-y-1 text-small">
            {result.certificate ? (
              <p>
                Your certificate {result.certificate.certificateNumber} is issued
                {result.certificate.expiresAt ? ` and is valid until ${formatDate(result.certificate.expiresAt)}` : ""}. You can renew it by taking the assessment again.
              </p>
            ) : null}
            <p className="text-text-secondary">A pass alone does not make a verified skill label. That needs an evidence review, which is not available yet.</p>
          </div>
        ) : (
          <p className="mt-1 text-small">
            Practise the topics above, then try again.{" "}
            {result.attemptsRemaining === 0 && !result.nextAttemptAt
              ? "You have used all your attempts."
              : result.nextAttemptAt
                ? `Next available: ${formatDateTime(result.nextAttemptAt)}.`
                : "You can retake it now."}
            {result.attemptsRemaining !== null && result.attemptsRemaining > 0 ? ` ${result.attemptsRemaining} ${result.attemptsRemaining === 1 ? "attempt" : "attempts"} left.` : ""}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-3 border-t border-border pt-4">
        {result.certificate && (
          <Link href="/certificates" className={cn(buttonVariants({ variant: "default" }), btn)}>
            View my certificates
          </Link>
        )}
        <Link href="/quizzes" className={cn(buttonVariants({ variant: result.certificate ? "outline" : "default" }), btn)}>
          Back to quizzes
        </Link>
      </div>
    </section>
  );
}
