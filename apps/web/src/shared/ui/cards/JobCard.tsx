import { CardActions, CardFrame, CardHeading, CardLink, CardMeta, Chip } from "./CardFrame";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { cn } from "@/shared/utils/cn";

// Job card (Document 2 section 8): title, company, location and mode, experience, required and
// preferred skills, fee and experienced-only chips; action: Apply. "Fee shown before the action."
export interface JobCardProps {
  title: string;
  company: string;
  location: string;
  /** For example "Hybrid". */
  mode: string;
  experience: string;
  requiredSkills: string[];
  preferredSkills?: string[];
  /** Placement fee text shown before the action, for example "Placement fee: 8.33% on joining". */
  fee: string;
  experiencedOnly?: boolean;
  /** The one main link (the job's page). */
  href: string;
  headingLevel?: "h2" | "h3" | "h4";
  className?: string;
}

export function JobCard({
  title,
  company,
  location,
  mode,
  experience,
  requiredSkills,
  preferredSkills = [],
  fee,
  experiencedOnly,
  href,
  headingLevel,
  className,
}: JobCardProps) {
  return (
    <CardFrame interactive className={className}>
      <div>
        <CardHeading as={headingLevel}>
          <CardLink href={href}>{title}</CardLink>
        </CardHeading>
        <CardMeta>
          {company} · {location} · {mode}
        </CardMeta>
        <CardMeta>{experience}</CardMeta>
      </div>
      <ul className="flex flex-wrap gap-2" aria-label="Required skills">
        {requiredSkills.map((s) => (
          <li key={s}>
            <Chip className="border-control">{s}</Chip>
          </li>
        ))}
      </ul>
      {preferredSkills.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Preferred skills">
          {preferredSkills.map((s) => (
            <li key={s}>
              <Chip>{s}</Chip>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Chip>{fee}</Chip>
        {experiencedOnly && <Chip>Experienced only</Chip>}
      </div>
      <CardActions>
        <span aria-hidden="true" className={cn(buttonVariants({ variant: "default", size: "sm" }), "pointer-events-none")}>
          Apply
        </span>
      </CardActions>
    </CardFrame>
  );
}
