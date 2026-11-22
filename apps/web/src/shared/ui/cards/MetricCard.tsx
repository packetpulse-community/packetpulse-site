import type { LucideIcon } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { CardFrame, CardLink, CardMeta } from "./CardFrame";

// Stats or metric card (Document 2 section 8): label, mono value, context or period; action: drill in.
// "Every number has a definition": `definition` is required and shown as visible text, never only a tooltip.
// Value: JetBrains Mono 30/36, weight 600, tabular numerals (section 5).
export interface MetricCardProps {
  label: string;
  value: string | number;
  /** Period or comparison: "Last 30 days". */
  context?: string;
  /** What the number counts, in plain words. Required. */
  definition: string;
  /** Drill in: makes the whole card one link. */
  href?: string;
  icon?: LucideIcon;
  /** Needs attention: adds the text "Needs attention" and a warning border (never colour alone). */
  attention?: boolean;
  /** Heading level of the label; default h2 (a card directly under the page H1). */
  headingLevel?: "h2" | "h3" | "h4";
  className?: string;
}

export function MetricCard({
  label,
  value,
  context,
  definition,
  href,
  icon: Icon,
  attention,
  headingLevel: Heading = "h2",
  className,
}: MetricCardProps) {
  const display = typeof value === "number" ? value.toLocaleString("en-IN") : value;
  return (
    <CardFrame interactive={!!href} className={cn("gap-2", attention && "border-warning", className)}>
      <div className="flex items-center gap-2 text-small text-text-secondary">
        {Icon && (
          <span aria-hidden="true" className="module-tile flex h-8 w-8 shrink-0 items-center justify-center rounded-grove-control">
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </span>
        )}
        <Heading className="font-medium">{href ? <CardLink href={href}>{label}</CardLink> : label}</Heading>
      </div>
      <p className="font-mono text-metric tabular-nums text-text">{display}</p>
      {context && <CardMeta>{context}</CardMeta>}
      {attention && <CardMeta className="font-semibold text-warning">Needs attention</CardMeta>}
      <CardMeta className="text-xs">{definition}</CardMeta>
    </CardFrame>
  );
}
