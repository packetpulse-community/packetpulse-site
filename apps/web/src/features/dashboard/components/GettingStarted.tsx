import Link from "next/link";
import { Check, Circle, Minus } from "lucide-react";
import { CardFrame, CardHeading, CardMeta } from "@/shared/ui/cards";
import type { ChecklistItem } from "../lib/loop-state";

// Getting-started list (SCR-004). Every row says Done, Not yet or Not tracked in words, with a glyph.
// "Not tracked" is used where the data does not exist yet, so a row is never marked missed by mistake.
export function GettingStarted({ items }: { items: ChecklistItem[] }) {
  const done = items.filter((i) => i.done === true).length;
  return (
    <CardFrame as="section" aria-labelledby="getting-started-title">
      <div>
        <CardHeading id="getting-started-title" as="h2">
          Getting started
        </CardHeading>
        <CardMeta className="mt-1">
          {done} of {items.length} done
        </CardMeta>
      </div>
      <ul className="flex flex-col gap-2" data-testid="getting-started">
        {items.map((item) => {
          const Glyph = item.done === true ? Check : item.done === false ? Circle : Minus;
          const state = item.done === true ? "Done" : item.done === false ? "Not yet" : "Not tracked";
          return (
            <li key={item.id} className="flex items-start gap-2 text-small">
              <Glyph aria-hidden="true" className={item.done === true ? "mt-0.5 h-4 w-4 shrink-0 text-state-success" : "mt-0.5 h-4 w-4 shrink-0 text-text-secondary"} strokeWidth={2.4} />
              <span className="min-w-0">
                {item.done === true ? (
                  <span>{item.label}</span>
                ) : (
                  <Link href={item.href} className="font-medium text-grove-brand-text hover:underline">
                    {item.label}
                  </Link>
                )}
                <span className="text-text-secondary">
                  {": "}
                  {state}
                  {item.note ? `. ${item.note}.` : ""}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </CardFrame>
  );
}
