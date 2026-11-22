import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { REQUIRED_ITEM_LABELS, type ProfileSummary } from "@packetpulse/types";
import { CardFrame, CardHeading, CardMeta } from "@/shared/ui/cards";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { cn } from "@/shared/utils/cn";
import type { NextStep } from "../lib/loop-state";

// The next step (SCR-004, DES-008, DES-009): ONE primary action, driven first by the missing required details
// (PRD-003: "the screen lists what is missing") and then by the first-action options from WF-001. The other
// options are secondary links, never a second primary button.
export function NextStepCard({ step, summary }: { step: NextStep; summary: ProfileSummary }) {
  return (
    <CardFrame as="section" aria-labelledby="next-step-title" className="gap-4 border-grove-brand">
      <div>
        <CardMeta className="font-medium text-grove-brand-text">Your next step</CardMeta>
        <CardHeading id="next-step-title" as="h2" className="mt-1 line-clamp-none text-section">
          {step.title}
        </CardHeading>
        <p className="mt-1 max-w-[65ch] text-body text-text-secondary">{step.body}</p>
      </div>
      {step.kind === "missing" && (
        <div>
          <h3 className="text-small font-semibold text-text">Still missing</h3>
          <ul className="mt-2 grid gap-1 text-small sm:grid-cols-2" data-testid="missing-items">
            {summary.missing.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-text-secondary" />
                {REQUIRED_ITEM_LABELS[item]}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Link href={step.action.href} className={cn(buttonVariants({ variant: "default", size: "lg" }))}>
          {step.action.label}
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
        {step.alternatives.length > 0 && (
          <>
            <span className="text-small text-text-secondary">Or:</span>
            {step.alternatives.map((alt) => (
              <Link key={alt.label} href={alt.href} className={cn(buttonVariants({ variant: "secondary" }))}>
                {alt.label}
              </Link>
            ))}
          </>
        )}
      </div>
    </CardFrame>
  );
}
