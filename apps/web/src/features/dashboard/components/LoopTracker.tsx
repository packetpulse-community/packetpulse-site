import { Check, Circle, CircleDashed, Info, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { CardFrame, CardHeading, CardMeta } from "@/shared/ui/cards";
import { cn } from "@/shared/utils/cn";
import { LOOP_STAGES } from "../lib/loop-stages";
import type { LoopStageStatus, LoopState } from "../lib/loop-state";

// The seven-stage loop tracker (SCR-004, DEC-001). Each stage is a card in its module colour (Doc 2 s4.2),
// with an icon, the stage name, a state in words plus a glyph (DES-007: never colour alone) and one plain
// sentence. A stage whose feature is not built says "Not available yet" and shows no progress.
const STATE_GLYPH: Record<LoopState, typeof Check> = {
  done: Check,
  "not-started": Circle,
  open: Info,
  unavailable: CircleDashed,
  error: TriangleAlert,
};

const STATE_TONE: Record<LoopState, string> = {
  done: "bg-state-success-soft text-state-success",
  "not-started": "bg-grove-subtle text-grove-text-secondary",
  open: "bg-state-information-soft text-state-information",
  unavailable: "bg-grove-subtle text-grove-text-secondary",
  error: "bg-state-warning-soft text-state-warning",
};

export function LoopTracker({ stages }: { stages: LoopStageStatus[] }) {
  return (
    <section aria-labelledby="loop-title" className="flex flex-col gap-4">
      <div>
        <h2 id="loop-title" className="text-section text-text">
          Your loop
        </h2>
        <p className="mt-1 max-w-[65ch] text-body text-text-secondary">
          Learn, Practice, Prove, Verify, Connect, Get hired, Grow. Each stage shows only what we can measure today.
        </p>
      </div>
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {LOOP_STAGES.map((def, index) => {
          const status = stages.find((s) => s.id === def.id);
          if (!status) return null;
          const Glyph = STATE_GLYPH[status.state];
          const Icon = def.icon;
          return (
            <li key={def.id} data-module={def.module} data-stage={def.id} data-state={status.state} className="flex">
              <CardFrame as="div" className="w-full gap-3">
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="module-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-grove-control">
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  </span>
                  <CardHeading as="h3">
                    <span className="sr-only">Stage {index + 1} of 7: </span>
                    {def.label}
                  </CardHeading>
                </div>
                <p>
                  <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-grove-pill px-2.5 py-0.5 text-xs font-semibold leading-5", STATE_TONE[status.state])}>
                    <Glyph aria-hidden="true" className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
                    {status.stateLabel}
                  </span>
                </p>
                <CardMeta>{status.detail}</CardMeta>
                {def.availability === "available" && def.href && (
                  <Link href={def.href} className="mt-auto w-fit text-small font-medium text-module hover:underline">
                    {def.linkLabel}
                    <span className="sr-only"> ({def.label})</span>
                  </Link>
                )}
              </CardFrame>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
