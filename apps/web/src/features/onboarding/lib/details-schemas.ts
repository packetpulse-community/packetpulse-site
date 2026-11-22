import { z } from "zod";
import {
  CareerGoalsSchema,
  CurrentCompanySchema,
  CurrentCtcSchema,
  DateOfBirthSchema,
  DomainSchema,
  LinkedinSchema,
  NoticePeriodDaysSchema,
  RequiredWhatsappNumberSchema,
  TargetRoleSchema,
  UNDER_AGE_MESSAGE,
  YearsOfExperienceSchema,
  ageOn,
  MINIMUM_AGE,
} from "@packetpulse/types";

// The forms for the PRD-003 required details (PRD-002 to PRD-006, TEST-001). Every rule comes from
// @packetpulse/types, the same definitions the API enforces, so a value the form accepts is a value
// the server accepts. Form fields hold strings; the resolver output is the parsed value.

/** What the forms hold while the member types. */
export interface DetailsFormValues {
  dateOfBirth: string;
  yearsOfExperience: string;
  domain: string;
  domainOther: string;
  targetRole: string;
  careerGoals: string;
  currentCompany: string;
  currentCtc: string;
  noticePeriodDays: string;
  linkedin: string;
  whatsappNumber: string;
}

export const EMPTY_DETAILS: DetailsFormValues = {
  dateOfBirth: "",
  yearsOfExperience: "",
  domain: "",
  domainOther: "",
  targetRole: "",
  careerGoals: "",
  currentCompany: "",
  currentCtc: "",
  noticePeriodDays: "",
  linkedin: "",
  whatsappNumber: "",
};

export const AboutSchema = z
  .object({
    dateOfBirth: z.string().min(1, "Enter your date of birth").pipe(DateOfBirthSchema),
    yearsOfExperience: YearsOfExperienceSchema,
    domain: z.string().min(1, "Choose your domain or industry").pipe(DomainSchema),
    domainOther: z.string().trim().max(80, "Use 80 characters or fewer").optional(),
  })
  .superRefine((v, ctx) => {
    if (v.domain === "other" && (v.domainOther ?? "").trim().length < 2) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["domainOther"], message: "Tell us your domain or industry" });
    }
  });

/** Goals are optional (not in PRD-003); company, CTC and notice period only for Experienced members. */
export function workSchema(experienced: boolean) {
  const base = { targetRole: TargetRoleSchema, careerGoals: z.union([z.literal(""), CareerGoalsSchema]) };
  return experienced
    ? z.object({
        ...base,
        currentCompany: CurrentCompanySchema,
        currentCtc: CurrentCtcSchema,
        noticePeriodDays: NoticePeriodDaysSchema,
      })
    : z.object(base);
}

export const ContactSchema = z.object({ linkedin: LinkedinSchema, whatsappNumber: RequiredWhatsappNumberSchema });

/** The whole required-details form (profile page). */
export function allDetailsSchema(experienced: boolean) {
  return z.intersection(z.intersection(AboutSchema, workSchema(experienced)), ContactSchema);
}

/** True when the typed date of birth is a real date that makes the member under 18 (PRD-004). */
export function isUnderAge(dateOfBirth: string, today: Date = new Date()): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) && ageOn(dateOfBirth, today) < MINIMUM_AGE && ageOn(dateOfBirth, today) >= 0;
}
export const isUnderAgeMessage = (message: string | undefined) => message === UNDER_AGE_MESSAGE;

/** The latest date of birth that still makes someone 18 today, for the date input's max. */
export function latestAdultBirthDate(today: Date = new Date()): string {
  const d = new Date(today);
  d.setUTCFullYear(d.getUTCFullYear() - MINIMUM_AGE);
  return d.toISOString().slice(0, 10);
}

/** Saved values to the strings the form shows. */
export function toFormValues(v: {
  dateOfBirth: string | null;
  yearsOfExperience: number | null;
  domain: string | null;
  domainOther: string | null;
  targetRole: string | null;
  careerGoals: string | null;
  currentCompany: string | null;
  currentCtc: number | null;
  noticePeriodDays: number | null;
  linkedin: string | null;
  whatsappNumber: string | null;
}): DetailsFormValues {
  return {
    dateOfBirth: v.dateOfBirth ?? "",
    yearsOfExperience: v.yearsOfExperience === null ? "" : String(v.yearsOfExperience),
    domain: v.domain ?? "",
    domainOther: v.domainOther ?? "",
    targetRole: v.targetRole ?? "",
    careerGoals: v.careerGoals ?? "",
    currentCompany: v.currentCompany ?? "",
    currentCtc: v.currentCtc === null ? "" : String(v.currentCtc),
    noticePeriodDays: v.noticePeriodDays === null ? "" : String(v.noticePeriodDays),
    linkedin: v.linkedin ?? "",
    // Shown the way it is typed: a stored +91 number reads back as its 10 digits.
    whatsappNumber: v.whatsappNumber?.startsWith("+91") ? v.whatsappNumber.slice(3) : (v.whatsappNumber ?? ""),
  };
}

/** A blank field means "not given": it passes, and the field-level rule still applies to anything typed. */
const optionalBlank = <T extends z.ZodTypeAny>(schema: T) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), schema.optional());

/**
 * The profile page form: every field is optional to save (an existing member can fill in what they
 * have now), but anything typed must pass the same rule as in onboarding. What is still missing is
 * listed by the server, not enforced here.
 */
export function profileDetailsSchema() {
  return z
    .object({
      dateOfBirth: optionalBlank(DateOfBirthSchema),
      yearsOfExperience: optionalBlank(YearsOfExperienceSchema),
      domain: optionalBlank(DomainSchema),
      domainOther: z.string().trim().max(80, "Use 80 characters or fewer").optional(),
      targetRole: optionalBlank(TargetRoleSchema),
      careerGoals: optionalBlank(CareerGoalsSchema),
      currentCompany: optionalBlank(CurrentCompanySchema),
      currentCtc: optionalBlank(CurrentCtcSchema),
      noticePeriodDays: optionalBlank(NoticePeriodDaysSchema),
      linkedin: optionalBlank(LinkedinSchema),
      whatsappNumber: optionalBlank(RequiredWhatsappNumberSchema),
    })
    .superRefine((v, ctx) => {
      if (v.domain === "other" && (v.domainOther ?? "").trim().length < 2) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["domainOther"], message: "Tell us your domain or industry" });
      }
    });
}
