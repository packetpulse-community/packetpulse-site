import { z } from "zod";
import {
  CandidateTypeSchema,
  CareerGoalsSchema,
  CurrentCompanySchema,
  CurrentCtcSchema,
  DateOfBirthSchema,
  DomainOtherSchema,
  DomainSchema,
  NoticePeriodDaysSchema,
  OptionalLinkedinSchema,
  TargetRoleSchema,
  YearsOfExperienceSchema,
  type CandidateType,
} from "./member-details";
import { REQUIRED_ITEMS, REQUIRED_ITEM_LABELS, type RequiredItem } from "./profile-completeness";
import { OptionalWhatsappNumberSchema } from "./whatsapp";

// Registration facts and onboarding (TASK-022, TASK-023; PRD-001, 003, 004, 006; API-001, API-006;
// TEST-001, TEST-003). One definition shared by the API and the web forms.

/** PRD-001: the email code length and lifetime. */
export const EMAIL_CODE_LENGTH = 6;
export const EMAIL_CODE_TTL_MINUTES = 10;
/** PRD-001 (proposed limits): wrong guesses before the code locks, and the lock length. */
export const EMAIL_CODE_MAX_ATTEMPTS = 5;
export const EMAIL_CODE_LOCK_MINUTES = 15;
/** Wait before another code can be requested for the same address (default, not in the docs). */
export const EMAIL_CODE_RESEND_COOLDOWN_SECONDS = 60;
/** Most codes one address can be sent in an hour (default, not in the docs). */
export const EMAIL_CODE_MAX_SENDS_PER_HOUR = 5;

// ---------------------------------------------------------------- Email code (PRD-001, API-002)

export const EmailCodeSchema = z.string().regex(/^\d{6}$/, "Enter the 6-digit code from your email");

export const VerifyEmailCodeSchema = z.object({
  email: z.string().email(),
  code: EmailCodeSchema,
});
export type VerifyEmailCodeDto = z.infer<typeof VerifyEmailCodeSchema>;

export const ResendEmailCodeSchema = z.object({ email: z.string().email(), captchaToken: z.string().max(4096).optional() });
export type ResendEmailCodeDto = z.infer<typeof ResendEmailCodeSchema>;

// ---------------------------------------------------------------- Onboarding (PRD-003, API-006)

/** What PRD-003 needs from the member, in the order the flow asks (see profile-completeness.ts). */
export const ONBOARDING_ITEMS = REQUIRED_ITEMS;
export type OnboardingItem = RequiredItem;
export const ONBOARDING_ITEM_LABELS = REQUIRED_ITEM_LABELS;

/**
 * Steps shown in the flow (WF-001): choose Fresher or Experienced, about you, work, skills,
 * contact and LinkedIn, then the resume review. "resume" is the only step with nothing required:
 * a parse failure, or no resume at all, falls back to manual entry and never blocks.
 */
export const ONBOARDING_STEPS = ["choice", "about", "work", "skills", "contact", "resume"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export const STEP_OF_ITEM: Record<OnboardingItem, OnboardingStep> = {
  candidateType: "choice",
  name: "about",
  emailVerified: "about",
  dateOfBirth: "about",
  yearsOfExperience: "about",
  domain: "about",
  targetRole: "work",
  currentCompany: "work",
  currentCtc: "work",
  noticePeriod: "work",
  skills: "skills",
  linkedin: "contact",
  whatsapp: "contact",
};

export { CareerGoalsSchema, TargetRoleSchema };

/** Blank clears an optional text value. */
const clearable = <T extends z.ZodTypeAny>(schema: T) =>
  z.union([z.literal(""), schema]).optional() as z.ZodOptional<z.ZodUnion<[z.ZodLiteral<"">, T]>>;

/** Any subset can be saved, so the flow can be left and resumed; completeness is judged by the server. */
export const SaveOnboardingSchema = z.object({
  candidateType: CandidateTypeSchema.optional(),
  dateOfBirth: DateOfBirthSchema.optional(),
  yearsOfExperience: YearsOfExperienceSchema.optional(),
  domain: DomainSchema.optional(),
  /** Needed when the domain is "other". */
  domainOther: clearable(DomainOtherSchema),
  targetRole: TargetRoleSchema.optional(),
  /** Optional (not in PRD-003). Blank clears it. */
  careerGoals: clearable(CareerGoalsSchema),
  /** PRD-005. Blank clears; anything else must match linkedin.com/in/name and is stored normalised. */
  linkedin: OptionalLinkedinSchema,
  /** PRD-006. Blank clears; anything else must be an Indian mobile and is stored as E.164. */
  whatsappNumber: OptionalWhatsappNumberSchema,
  // Experienced members only (PRD-003). Accepted for anyone; only required of Experienced members.
  currentCompany: clearable(CurrentCompanySchema),
  currentCtc: CurrentCtcSchema.optional(),
  noticePeriodDays: NoticePeriodDaysSchema.optional(),
});
export type SaveOnboardingDto = z.infer<typeof SaveOnboardingSchema>;
/** What a client sends: the same fields before parsing (numbers and text as typed). */
export type SaveOnboardingInput = z.input<typeof SaveOnboardingSchema>;

/** GET/PUT /onboarding: what is saved so far and what is still missing. */
export interface OnboardingStatus {
  /** The member finished the flow (the dashboard opens). Existing members are marked complete. */
  complete: boolean;
  completedAt: string | null;
  /** Required items still missing, in the order the flow asks for them (PRD-003, TEST-003). */
  missing: OnboardingItem[];
  /** True while anything required is missing: applying for jobs is blocked (Doc 3 s2.1). */
  applyBlocked: boolean;
  /** The first step with something missing; "resume" once the required items are in. */
  nextStep: OnboardingStep | null;
  candidateType: CandidateType | null;
  /** True for an existing member whose value is only the migration's proposal: show the one-time confirmation. */
  candidateTypeNeedsConfirmation: boolean;
  values: {
    /** Own record only: date of birth, compensation and contact details are field-protected (SEC-02). */
    dateOfBirth: string | null;
    yearsOfExperience: number | null;
    domain: string | null;
    domainOther: string | null;
    targetRole: string | null;
    careerGoals: string | null;
    linkedin: string | null;
    whatsappNumber: string | null;
    currentCompany: string | null;
    currentCtc: number | null;
    noticePeriodDays: number | null;
    skillCount: number;
  };
}
