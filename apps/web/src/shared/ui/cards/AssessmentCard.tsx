import { StatusChip, type StatusTone } from "@/shared/ui/primitives/StatusChip";
import { cn } from "@/shared/utils/cn";
import { CardActions, CardFrame, CardHeading, CardMeta, Chip } from "./CardFrame";

// Assessment and learning card (Document 2 section 8): title, level, state chip, progress, price chip;
// actions: start, continue, buy. "Locked states say how to unlock": `lockedReason` is required text when
// the card is locked, shown in the card and linked to the disabled action.
export interface AssessmentCardProps {
  title: string;
  level: string;
  state: { tone: StatusTone; label: string };
  /** 0 to 100; omitted when not started. */
  progress?: number;
  /** For example "Free" or "₹499". */
  price?: string;
  /** If set, the card is locked and this says how to unlock it. */
  lockedReason?: string;
  /** The action button (Start, Continue or Buy). It is disabled by the caller when locked. */
  action: React.ReactNode;
  headingLevel?: "h2" | "h3" | "h4";
  className?: string;
}

export function AssessmentCard({ title, level, state, progress, price, lockedReason, action, headingLevel, className }: AssessmentCardProps) {
  const v = progress === undefined ? undefined : Math.max(0, Math.min(100, Math.round(progress)));
  return (
    <CardFrame className={className}>
      <div>
        <CardHeading as={headingLevel}>{title}</CardHeading>
        <CardMeta>{level}</CardMeta>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusChip tone={state.tone}>{state.label}</StatusChip>
        {price && <Chip>{price}</Chip>}
      </div>
      {v !== undefined && (
        <div className="flex flex-col gap-1">
          <CardMeta>
            Progress <span className="font-mono tabular-nums text-text">{v}%</span>
          </CardMeta>
          <div role="progressbar" aria-label={`${title} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} className="h-2 overflow-hidden rounded-grove-pill bg-surface-subtle">
            <div className={cn("module-progress h-full")} style={{ width: `${v}%` }} />
          </div>
        </div>
      )}
      {lockedReason && <CardMeta className="text-text">{lockedReason}</CardMeta>}
      <CardActions>{action}</CardActions>
    </CardFrame>
  );
}
