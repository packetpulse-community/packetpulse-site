import type { CandidateType } from "./member-details";
import { LINKEDIN_PATTERN } from "./member-details";

// PRD-003 (required details), PRD-008 (completeness and recruiter readiness, shown separately),
// WF-001, TEST-003. Pure rules over a set of facts, so the API, the web screens and the tests
// all use one definition.

/**
 * PRD-003, in the order the flow asks for them. Everyone: name, date of birth, years of experience,
 * domain or industry, current or target role, at least one skill, LinkedIn profile, verified email,
 * WhatsApp number. Experienced members also: current company, current CTC, notice period.
 */
export const REQUIRED_ITEMS = [
  "candidateType",
  "name",
  "emailVerified",
  "dateOfBirth",
  "yearsOfExperience",
  "domain",
  "targetRole",
  "currentCompany",
  "currentCtc",
  "noticePeriod",
  "skills",
  "linkedin",
  "whatsapp",
] as const;
export type RequiredItem = (typeof REQUIRED_ITEMS)[number];

export const REQUIRED_ITEM_LABELS: Record<RequiredItem, string> = {
  candidateType: "Fresher or Experienced",
  name: "Your name",
  emailVerified: "Verified email",
  dateOfBirth: "Date of birth",
  yearsOfExperience: "Years of experience",
  domain: "Domain or industry",
  targetRole: "Current or target role",
  currentCompany: "Current company",
  currentCtc: "Current CTC",
  noticePeriod: "Notice period",
  skills: "At least one skill",
  linkedin: "LinkedIn profile",
  whatsapp: "WhatsApp number",
};

/** Only Experienced members give these (PRD-003). */
export const EXPERIENCED_ONLY_ITEMS: readonly RequiredItem[] = ["currentCompany", "currentCtc", "noticePeriod"];

export function requiredItemsFor(type: CandidateType | null): RequiredItem[] {
  return REQUIRED_ITEMS.filter((item) => type === "experienced" || !EXPERIENCED_ONLY_ITEMS.includes(item));
}

/** What the screens and the API know about a member. All values are the member's own. */
export interface MemberFacts {
  firstName: string;
  lastName: string;
  emailVerified: boolean;
  candidateType: CandidateType | null;
  /** False while the choice is only the migration's proposal for an existing member. */
  candidateTypeConfirmed: boolean;
  dateOfBirth: string | null;
  yearsOfExperience: number | null;
  domain: string | null;
  domainOther: string | null;
  targetRole: string | null;
  careerGoals: string | null;
  bio: string | null;
  skillCount: number;
  linkedin: string | null;
  whatsappNumber: string | null;
  currentCompany: string | null;
  currentCtc: number | null;
  noticePeriodDays: number | null;
  resume: { hasCurrent: boolean; ready: boolean; pendingSuggestions: number };
}

const filled = (value: string | null | undefined) => !!value && value.trim().length > 0;

/** Whether one required item is satisfied. */
export function isItemDone(item: RequiredItem, f: MemberFacts): boolean {
  switch (item) {
    case "candidateType":
      // A proposal made by the migration is not yet the member's choice (PRD-002).
      return f.candidateType !== null && f.candidateTypeConfirmed;
    case "name":
      return filled(f.firstName) && filled(f.lastName);
    case "emailVerified":
      return f.emailVerified;
    case "dateOfBirth":
      return f.dateOfBirth !== null;
    case "yearsOfExperience":
      return f.yearsOfExperience !== null;
    case "domain":
      return filled(f.domain) && (f.domain !== "other" || filled(f.domainOther));
    case "targetRole":
      return filled(f.targetRole);
    case "currentCompany":
      return filled(f.currentCompany);
    case "currentCtc":
      return f.currentCtc !== null;
    case "noticePeriod":
      return f.noticePeriodDays !== null;
    case "skills":
      return f.skillCount > 0;
    case "linkedin":
      return filled(f.linkedin) && LINKEDIN_PATTERN.test(f.linkedin!);
    case "whatsapp":
      return filled(f.whatsappNumber);
  }
}

/** Required items still missing, in the order the flow asks (TEST-003). */
export function missingItems(f: MemberFacts): RequiredItem[] {
  return requiredItemsFor(f.candidateType).filter((item) => !isItemDone(item, f));
}

/** Doc 3 section 2.1: applying for jobs stays blocked until the required details are complete. */
export function isApplyBlocked(f: MemberFacts): boolean {
  return missingItems(f).length > 0;
}

// ---------------------------------------------------------------- Completeness (PRD-008)

export interface CompletenessItem {
  key: string;
  label: string;
  done: boolean;
  /** Required by PRD-003 for this member, or an optional extra. */
  required: boolean;
}
export interface ProfileCompleteness {
  /** 0 to 100, whole number. */
  percent: number;
  done: number;
  total: number;
  items: CompletenessItem[];
}

/**
 * Applied best suggestion, awaiting owner review: completeness is the share of the member's own
 * details that are filled. Counted: every PRD-003 item the member supplies (name and the verified
 * email are not counted: they are always there once the member can sign in), plus three optional
 * extras: goals, a short bio, and a resume.
 */
export function profileCompleteness(f: MemberFacts): ProfileCompleteness {
  const required: CompletenessItem[] = requiredItemsFor(f.candidateType)
    .filter((item) => item !== "name" && item !== "emailVerified")
    .map((item) => ({ key: item, label: REQUIRED_ITEM_LABELS[item], done: isItemDone(item, f), required: true }));
  const optional: CompletenessItem[] = [
    { key: "careerGoals", label: "Your goals", done: filled(f.careerGoals), required: false },
    { key: "bio", label: "A short bio", done: filled(f.bio), required: false },
    { key: "resume", label: "A resume", done: f.resume.hasCurrent, required: false },
  ];
  const items = [...required, ...optional];
  const done = items.filter((i) => i.done).length;
  return { percent: Math.round((done / items.length) * 100), done, total: items.length, items };
}

// ---------------------------------------------------------------- Recruiter readiness (PRD-008)

export const READINESS_DISCLAIMER = "Recruiter readiness is not a promise or a guarantee of a job.";

export interface ReadinessCriterion {
  key: "requiredDetails" | "resumeReviewed" | "skill";
  label: string;
  done: boolean;
}
export interface RecruiterReadiness {
  ready: boolean;
  criteria: ReadinessCriterion[];
  /** Always present: readiness is never a hiring guarantee (PRD-008). */
  disclaimer: string;
  /** Verified skills will be added to the criteria later. */
  note: string;
}

/**
 * Applied best suggestion, awaiting owner review: ready when the required details are complete, a
 * resume has been reviewed (uploaded, parsed and every suggestion accepted or declined), and at
 * least one skill is listed. Verified skills are added when verification exists.
 */
export function recruiterReadiness(f: MemberFacts): RecruiterReadiness {
  const criteria: ReadinessCriterion[] = [
    { key: "requiredDetails", label: "Required details are complete", done: !isApplyBlocked(f) },
    { key: "resumeReviewed", label: "A resume is uploaded and reviewed", done: f.resume.hasCurrent && f.resume.ready && f.resume.pendingSuggestions === 0 },
    { key: "skill", label: "At least one skill is listed", done: f.skillCount > 0 },
  ];
  return {
    ready: criteria.every((c) => c.done),
    criteria,
    disclaimer: READINESS_DISCLAIMER,
    note: "Verified skills will count here once skill verification is available.",
  };
}

/** GET /onboarding/summary: everything the dashboard and the profile page need in one call. */
export interface ProfileSummary {
  candidateType: CandidateType | null;
  /** True for an existing member whose Fresher/Experienced value is still the migration's proposal. */
  candidateTypeNeedsConfirmation: boolean;
  missing: RequiredItem[];
  /** True while any required detail is missing: applying for jobs is blocked (Doc 3 s2.1; M6 uses this). */
  applyBlocked: boolean;
  completeness: ProfileCompleteness;
  readiness: RecruiterReadiness;
}

export function buildProfileSummary(f: MemberFacts): ProfileSummary {
  const missing = missingItems(f);
  return {
    candidateType: f.candidateType,
    candidateTypeNeedsConfirmation: f.candidateType !== null && !f.candidateTypeConfirmed,
    missing,
    applyBlocked: missing.length > 0,
    completeness: profileCompleteness(f),
    readiness: recruiterReadiness(f),
  };
}
