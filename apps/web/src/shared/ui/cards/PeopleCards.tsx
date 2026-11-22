import { VerificationChip, StatusChip, type StatusTone } from "@/shared/ui/primitives/StatusChip";
import { cn } from "@/shared/utils/cn";
import { Avatar, CardActions, CardFrame, CardHeading, CardMeta, Chip } from "./CardFrame";

// People cards (Document 2 section 8). Types leave out what the document says must never appear, so the
// rule cannot be broken by a caller: ProfileCard has no compensation or contact fields, CandidateCard has
// no date of birth.

export interface ProfileCardProps {
  name: string;
  avatarUrl?: string | null;
  role: string;
  location?: string;
  /** Skills that carry a verification label. */
  verifiedSkills?: string[];
  /** 0 to 100. */
  completeness?: number;
  /** View and message actions, as nodes. */
  actions?: React.ReactNode;
  headingLevel?: "h2" | "h3" | "h4";
  className?: string;
}

/** Profile card: avatar, name, role and location, verified skills, completeness; actions View, message. */
export function ProfileCard({ name, avatarUrl, role, location, verifiedSkills = [], completeness, actions, headingLevel, className }: ProfileCardProps) {
  return (
    <CardFrame className={className}>
      <div className="flex items-start gap-3">
        <Avatar name={name} src={avatarUrl} className="h-12 w-12" />
        <div className="min-w-0">
          <CardHeading as={headingLevel}>{name}</CardHeading>
          <CardMeta>{[role, location].filter(Boolean).join(" · ")}</CardMeta>
        </div>
      </div>
      {verifiedSkills.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Verified skills">
          {verifiedSkills.map((s) => (
            <li key={s}>
              <Chip>{s}</Chip>
            </li>
          ))}
        </ul>
      )}
      {completeness !== undefined && <Completeness value={completeness} />}
      {actions && <CardActions>{actions}</CardActions>}
    </CardFrame>
  );
}

/** Progress in the active module's accent, with the value in text. */
export function Completeness({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="flex flex-col gap-1">
      <p className="text-small text-text-secondary">
        Profile completeness <span className="font-mono tabular-nums text-text">{v}%</span>
      </p>
      <div role="progressbar" aria-label="Profile completeness" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} className="h-2 overflow-hidden rounded-grove-pill bg-surface-subtle">
        <div className="module-progress h-full" style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}

export interface MemberCardProps {
  name: string;
  avatarUrl?: string | null;
  reputation: number;
  expertise?: string[];
  /** Follow and mentor request actions. */
  actions?: React.ReactNode;
  headingLevel?: "h2" | "h3" | "h4";
  className?: string;
}

/** Member and community card: avatar, name, reputation, expertise; actions follow, mentor request. */
export function MemberCard({ name, avatarUrl, reputation, expertise = [], actions, headingLevel, className }: MemberCardProps) {
  return (
    <CardFrame className={className}>
      <div className="flex items-start gap-3">
        <Avatar name={name} src={avatarUrl} />
        <div className="min-w-0">
          <CardHeading as={headingLevel}>{name}</CardHeading>
          <CardMeta className="tabular-nums">Reputation {reputation.toLocaleString("en-IN")}</CardMeta>
        </div>
      </div>
      {expertise.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Expertise">
          {expertise.map((e) => (
            <li key={e}>
              <Chip>{e}</Chip>
            </li>
          ))}
        </ul>
      )}
      {actions && <CardActions>{actions}</CardActions>}
    </CardFrame>
  );
}

export interface CandidateCardProps {
  name: string;
  role: string;
  /** For example "4 years". */
  experience: string;
  decision: { tone: StatusTone; label: string };
  stage: string;
  /** 0 to 100, shown with its meaning; no unexplained scores (DES-003). */
  score?: { value: number; label: string };
  /** For example "Waiting 3 days". */
  waiting?: string;
  actions?: React.ReactNode;
  headingLevel?: "h2" | "h3" | "h4";
  className?: string;
}

/** Candidate card: name, role, experience, decision and stage chips, score, waiting time; review, compare. Never shows date of birth. */
export function CandidateCard({ name, role, experience, decision, stage, score, waiting, actions, headingLevel, className }: CandidateCardProps) {
  return (
    <CardFrame className={className}>
      <div>
        <CardHeading as={headingLevel}>{name}</CardHeading>
        <CardMeta>
          {role} · {experience}
        </CardMeta>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusChip tone={decision.tone}>{decision.label}</StatusChip>
        <Chip>{stage}</Chip>
      </div>
      {(score || waiting) && (
        <CardMeta className={cn("flex flex-wrap gap-x-4 tabular-nums")}>
          {score && (
            <span>
              {score.label} <span className="font-mono text-text">{score.value}</span>
            </span>
          )}
          {waiting && <span>{waiting}</span>}
        </CardMeta>
      )}
      {actions && <CardActions>{actions}</CardActions>}
    </CardFrame>
  );
}

export { VerificationChip };
