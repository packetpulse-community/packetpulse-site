import { z } from "zod";

// The member details PRD-003 requires, and the single definition of each rule (PRD-002 to PRD-006,
// OPEN-20, DEC-018, TEST-001). Kept free of other local imports so auth.ts, users.ts and
// onboarding.ts can all use it without a cycle. Values the documents leave open are marked
// "Applied best suggestion, awaiting owner review" in the comment above them.

// ---------------------------------------------------------------- Age (PRD-003, PRD-004, OPEN-20)

/** PRD-004 / OPEN-20: "18 or older at registration, checked from date of birth". */
export const MINIMUM_AGE = 18;

/** Whole years between a YYYY-MM-DD date of birth and `today`, by calendar date (UTC). */
export function ageOn(dateOfBirth: string, today: Date = new Date()): number {
  const [y = 0, m = 0, d = 0] = dateOfBirth.split("-").map(Number);
  let age = today.getUTCFullYear() - y;
  const beforeBirthday = today.getUTCMonth() + 1 < m || (today.getUTCMonth() + 1 === m && today.getUTCDate() < d);
  if (beforeBirthday) age -= 1;
  return age;
}

export const UNDER_AGE_MESSAGE = `PacketPulse is for members aged ${MINIMUM_AGE} or older`;

export const DateOfBirthSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth as YYYY-MM-DD")
  .superRefine((value, ctx) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a real date" });
      return;
    }
    const age = ageOn(value);
    if (age < 0 || age > 110) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a real date of birth" });
    else if (age < MINIMUM_AGE) ctx.addIssue({ code: z.ZodIssueCode.custom, message: UNDER_AGE_MESSAGE });
  });

// ---------------------------------------------------------------- Fresher or Experienced (PRD-002)

export const CANDIDATE_TYPES = ["fresher", "experienced"] as const;
export const CandidateTypeSchema = z.enum(CANDIDATE_TYPES);
export type CandidateType = z.infer<typeof CandidateTypeSchema>;

export const CANDIDATE_TYPE_LABELS: Record<CandidateType, string> = { fresher: "Fresher", experienced: "Experienced" };

/**
 * Owner decision (22 Nov 2026): Fresher = under 1 year of experience, an intern, a student, or
 * project-work experience only; Experienced = everyone else.
 */
export const CANDIDATE_TYPE_DESCRIPTIONS: Record<CandidateType, string> = {
  fresher: "Under 1 year of experience, an intern, a student, or project work only.",
  experienced: "Everyone else, with a year or more of work experience.",
};

/** Owner decision (22 Nov 2026): student maps to Fresher; junior, mid, senior and lead to Experienced. */
export function candidateTypeFromLegacyLevel(level: "student" | "junior" | "mid" | "senior" | "lead"): CandidateType {
  return level === "student" ? "fresher" : "experienced";
}

// ---------------------------------------------------------------- LinkedIn (PRD-005)

/**
 * PRD-005: "LinkedIn must match linkedin.com/in/name". The scheme and "www." (or a country
 * prefix such as "in.") are optional; the name is 3 to 100 letters, digits, "-", "_" or %-escapes.
 * A link is a syntax check only, never proof of skill or experience.
 */
export const LINKEDIN_PATTERN = /^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/([A-Za-z0-9_%-]{3,100})\/?(?:[?#].*)?$/i;
export const LINKEDIN_FORMAT_HINT = "Enter your LinkedIn profile address, like linkedin.com/in/your-name";

/** The profile address as stored (https://www.linkedin.com/in/name), or null when it does not match. */
export function normaliseLinkedinUrl(raw: string): string | null {
  const match = LINKEDIN_PATTERN.exec(raw.trim());
  return match ? `https://www.linkedin.com/in/${match[1]}` : null;
}

/** Required: must match the pattern. Output is the normalised address. */
export const LinkedinSchema = z
  .string({ required_error: "Enter your LinkedIn profile address" })
  .max(300)
  .transform((value, ctx): string => {
    const normalised = normaliseLinkedinUrl(value);
    if (!normalised) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: value.trim() === "" ? "Enter your LinkedIn profile address" : LINKEDIN_FORMAT_HINT });
      return z.NEVER;
    }
    return normalised;
  });
/** In a partial save: blank clears the address, anything else must match. */
export const OptionalLinkedinSchema = z
  .string()
  .max(300)
  .optional()
  .transform((value, ctx): string | undefined => {
    if (value === undefined) return undefined;
    if (value.trim() === "") return "";
    const normalised = normaliseLinkedinUrl(value);
    if (!normalised) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: LINKEDIN_FORMAT_HINT });
      return z.NEVER;
    }
    return normalised;
  });

// ---------------------------------------------------------------- Experience, domain, role (PRD-003)

/** A blank form value is "not given", not 0 (z.coerce would turn "" into 0). */
const numberField = <T extends z.ZodTypeAny>(schema: T) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? Number.NaN : v), schema);

/** Whole years; 0 means under a year. Applied best suggestion, awaiting owner review (0 to 60). */
export const YearsOfExperienceSchema = numberField(z.coerce
  .number({ invalid_type_error: "Enter your years of experience, 0 if under a year" })
  .int("Enter whole years, 0 if under a year")
  .min(0, "Enter 0 or more years")
  .max(60, "Enter 60 years or fewer"));

/**
 * "Domain or industry" (PRD-003). The documents give no list. Applied best suggestion, awaiting
 * owner review: a short list for a networking and IT audience, plus Other (free text).
 */
export const DOMAIN_OPTIONS = [
  { value: "networking", label: "Networking" },
  { value: "network_security", label: "Network security" },
  { value: "cloud_devops", label: "Cloud and DevOps" },
  { value: "telecom", label: "Telecom" },
  { value: "software", label: "Software development" },
  { value: "data_ai", label: "Data and AI" },
  { value: "it_support", label: "IT support and operations" },
  { value: "banking_finance", label: "Banking and finance" },
  { value: "education", label: "Education" },
  { value: "other", label: "Other" },
] as const;
export const DOMAIN_VALUES = DOMAIN_OPTIONS.map((o) => o.value) as [string, ...string[]];
export const DomainSchema = z.enum(DOMAIN_VALUES, { errorMap: () => ({ message: "Choose your domain or industry" }) });
export const DomainOtherSchema = z.string().trim().min(2, "Tell us your domain or industry").max(80);

export const TargetRoleSchema = z.string().trim().min(2, "Enter a role, e.g. Network Engineer").max(100);
/** Goals are not in PRD-003: optional. */
export const CareerGoalsSchema = z.string().trim().min(10, "Tell us a little more (at least 10 characters)").max(1000);

// Experienced members only (PRD-003).
export const CurrentCompanySchema = z.string().trim().min(2, "Enter your current company").max(120);
/** Applied best suggestion, awaiting owner review: whole rupees per year, 0 to 10 crore. */
export const CURRENT_CTC_MAX = 100_000_000;
export const CurrentCtcSchema = numberField(z.coerce
  .number({ invalid_type_error: "Enter your current CTC in rupees per year" })
  .int("Enter whole rupees per year")
  .min(0, "Enter 0 or more")
  .max(CURRENT_CTC_MAX, "That amount is too large; enter rupees per year"));
/** Applied best suggestion, awaiting owner review: whole days, 0 to 365. */
export const NOTICE_PERIOD_MAX_DAYS = 365;
export const NoticePeriodDaysSchema = numberField(z.coerce
  .number({ invalid_type_error: "Enter your notice period in days" })
  .int("Enter whole days")
  .min(0, "Enter 0 or more days")
  .max(NOTICE_PERIOD_MAX_DAYS, `Enter ${NOTICE_PERIOD_MAX_DAYS} days or fewer`));
