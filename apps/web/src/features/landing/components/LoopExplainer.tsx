import Link from "next/link";
import { Check, CircleDashed } from "lucide-react";
import { LOOP_STAGES } from "@/features/dashboard/lib/loop-stages";
import { CardFrame, CardHeading, CardMeta } from "@/shared/ui/cards";

// SCR-001: "Explain the product loop". DEC-001: Learn, Practice, Prove, Verify, Connect, Get Hired, Grow is the
// test for every feature. Each stage is a card in its module colour (Doc 2 s8, s4.2; the page itself stays
// neutral). Honest about today: a stage whose feature is not built says "Not available yet" in words with a glyph.
export function LoopExplainer() {
  return (
    <section aria-labelledby="loop-title" className="container py-16">
      <div className="mb-8 flex max-w-3xl flex-col gap-3">
        <h2 id="loop-title" className="text-section text-text">
          How PacketPulse works
        </h2>
        <p className="text-body text-text-secondary">
          Every feature has to serve one loop. Learn and Practice build skill. Prove and Verify make it believable.
          Connect puts it in front of the community and, later, employers. Grow keeps it going after you are hired.
        </p>
      </div>
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {LOOP_STAGES.map((stage, i) => {
          const Icon = stage.icon;
          const available = stage.availability === "available";
          return (
            <li key={stage.id} data-module={stage.module} className="flex">
              <CardFrame as="div" className="w-full">
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="module-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-grove-control">
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  </span>
                  <CardHeading as="h3">
                    <span className="font-mono text-small text-text-secondary tabular-nums">{i + 1}. </span>
                    {stage.label}
                  </CardHeading>
                </div>
                <p className="text-body text-text">{stage.what}</p>
                <p>
                  <span
                    className={
                      available
                        ? "inline-flex items-center gap-1 whitespace-nowrap rounded-grove-pill bg-state-success-soft px-2.5 py-0.5 text-xs font-semibold leading-5 text-state-success"
                        : "inline-flex items-center gap-1 whitespace-nowrap rounded-grove-pill bg-grove-subtle px-2.5 py-0.5 text-xs font-semibold leading-5 text-grove-text-secondary"
                    }
                  >
                    {available ? <Check aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.4} /> : <CircleDashed aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.4} />}
                    {available ? "Available now" : "Not available yet"}
                  </span>
                </p>
                <CardMeta>{stage.today}</CardMeta>
                {available && stage.href && (
                  <Link href={stage.href} className="mt-auto w-fit text-small font-medium text-module hover:underline">
                    {stage.linkLabel}
                    <span className="sr-only"> ({stage.label})</span>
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
