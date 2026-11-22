"use client";

import { useId, useState } from "react";
import { VerificationChip, type VerificationLabel } from "@/shared/ui/primitives/StatusChip";
import { CardFrame, CardMeta } from "./CardFrame";

// Verification and achievement badge (Document 2 section 8): label, glyph, skill; evidence detail on
// click (a button that opens the detail); the detail shows who decided, the date and the expiry.
// The label wording and glyph come from VerificationChip (DEC-013, section 4.3).
export interface BadgeCardProps {
  label: VerificationLabel;
  skill: string;
  evidence: { decidedBy: string; date: string; expires?: string };
  className?: string;
}

export function BadgeCard({ label, skill, evidence, className }: BadgeCardProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <CardFrame className={className}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-card-title">{skill}</p>
        <VerificationChip label={label} />
      </div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="min-h-10 w-fit rounded-grove-control text-small font-medium text-primary-text underline underline-offset-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus focus-visible:ring-offset-2 [@media(pointer:coarse)]:min-h-11"
      >
        {open ? "Hide evidence" : "Show evidence"}
      </button>
      <dl id={id} hidden={!open} className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-small">
        <dt className="text-text-secondary">Decided by</dt>
        <dd>{evidence.decidedBy}</dd>
        <dt className="text-text-secondary">Date</dt>
        <dd>{evidence.date}</dd>
        <dt className="text-text-secondary">Expires</dt>
        <dd>{evidence.expires ?? "Does not expire"}</dd>
      </dl>
      {!open && <CardMeta className="sr-only">Evidence details are hidden.</CardMeta>}
    </CardFrame>
  );
}
