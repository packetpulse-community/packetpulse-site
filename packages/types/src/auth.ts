import { z } from "zod";
import { RegistrationConsentsSchema } from "./consent";
import { CandidateTypeSchema, DateOfBirthSchema } from "./member-details";
import { OptionalWhatsappNumberSchema } from "./whatsapp";

// New-password policy: OPEN-13 / Document 1 section 10.9 (approved 22 Nov 2026): "At least 12 characters,
// checked against known breached passwords, no complexity rules and no forced rotation". The backend
// validates with PasswordSchema and the web helper reads the same constants, so the two cannot disagree.
// There is deliberately no uppercase, number or symbol rule, and nothing here expires a password.
export const PASSWORD_MIN_LENGTH = 12;
/**
 * bcrypt only uses the first 72 BYTES of a password, so anything after that would be ignored without a word.
 * We refuse a longer password instead of silently cutting it (a multi-byte character, such as a Hindi letter,
 * takes 3 bytes, so the limit in characters is lower for those).
 */
export const PASSWORD_MAX_BYTES = 72;

/** Characters as a person counts them (code points), not UTF-16 units. */
export function passwordLength(password: string): number {
  return Array.from(password).length;
}
/** Bytes as bcrypt counts them (UTF-8). */
export function passwordBytes(password: string): number {
  return new TextEncoder().encode(password).length;
}

export const PASSWORD_TOO_SHORT_MESSAGE = `Password is too short. Use at least ${PASSWORD_MIN_LENGTH} characters.`;
export const PASSWORD_TOO_LONG_MESSAGE = `Password is too long. We can use at most ${PASSWORD_MAX_BYTES} bytes (about ${PASSWORD_MAX_BYTES} letters or numbers; fewer if it has accented or non-Latin characters). Shorten it.`;
/** Shown when the password appears in a list of passwords leaked in data breaches (checked on the server). */
export const PASSWORD_BREACHED_MESSAGE =
  "This password has appeared in a data breach, so attackers already know it. Choose a different one. A few unrelated words make a strong password.";

export const PasswordSchema = z
  .string()
  .refine((value) => passwordLength(value) >= PASSWORD_MIN_LENGTH, { message: PASSWORD_TOO_SHORT_MESSAGE })
  .refine((value) => passwordBytes(value) <= PASSWORD_MAX_BYTES, { message: PASSWORD_TOO_LONG_MESSAGE });

// Matches the Prisma ProfessionalExperience enum exactly (apps/backend/prisma/schema.prisma).
export const ProfessionalExperienceSchema = z.enum(["student", "junior", "mid", "senior", "lead"]);

// Cloudflare Turnstile token (TASK-013). Optional: only sent, and only required by the
// backend, when bot protection is enabled.
const captchaToken = z.string().max(4096).optional();

export const RegisterSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  email: z.string().email(),
  password: PasswordSchema,
  // PRD-006: a valid 10-digit Indian mobile; stored as E.164. Required before applying (PRD-003),
  // asked for in onboarding if it is not given here.
  whatsappNumber: OptionalWhatsappNumberSchema,
  // PRD-002 / SCR-003: "Email, 6-digit code, Fresher or Experienced". The Join form always sends it;
  // other clients may leave it out and are asked in onboarding.
  candidateType: CandidateTypeSchema.optional(),
  // PRD-004 / OPEN-20: "18 or older at registration, checked from date of birth". When given, a date
  // that makes the person under 18 is refused and no account is created. Stored under field protection.
  dateOfBirth: DateOfBirthSchema.optional(),
  /** The 1.x level. No longer asked for; kept so older clients still work. */
  professionalExperience: ProfessionalExperienceSchema.optional(),
  // PRD-004: the member confirms they are 18 or older. Stored as a timestamped attestation; the
  // date of birth itself is collected in onboarding (PRD-003) under field protection.
  ageConfirmed: z.literal(true, { errorMap: () => ({ message: "Please confirm you are 18 or older" }) }),
  // What the member accepted, by policy version (TASK-025, PRD-010). Replaces the client-only
  // terms tick: the Terms and the Privacy Policy must be in the list.
  consents: RegistrationConsentsSchema,
  captchaToken,
});
export type RegisterDto = z.infer<typeof RegisterSchema>;

export const RegisterAdminSchema = RegisterSchema.extend({
  // Admin sign-up predates consent capture; an admin without records is asked at first sign-in.
  consents: RegistrationConsentsSchema.optional(),
  // Same reason: admins are created through the secret code, not the public form.
  ageConfirmed: z.literal(true).optional(),
  adminSecureCode: z.string().min(1),
});
export type RegisterAdminDto = z.infer<typeof RegisterAdminSchema>;

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  captchaToken,
});
export type LoginDto = z.infer<typeof LoginSchema>;

export const ForgotPasswordSchema = z.object({
  email: z.string().email(),
  captchaToken,
});
export type ForgotPasswordDto = z.infer<typeof ForgotPasswordSchema>;

export const VerifyOtpSchema = z.object({
  email: z.string().email(),
  otp: z.string().length(6),
  captchaToken,
});
export type VerifyOtpDto = z.infer<typeof VerifyOtpSchema>;

// Asks only whether a password appears in a breach list, before it is submitted (shown once the field is left).
// No account is involved and nothing is stored. The same check runs again on the server when the password is set.
export const PasswordCheckSchema = z.object({ password: z.string().min(1).max(200) });
export type PasswordCheckDto = z.infer<typeof PasswordCheckSchema>;

export const ResetPasswordSchema = z.object({
  tempToken: z.string().min(1),
  password: PasswordSchema,
});
export type ResetPasswordDto = z.infer<typeof ResetPasswordSchema>;

export const VerifyEmailSchema = z.object({
  token: z.string().min(1),
});
