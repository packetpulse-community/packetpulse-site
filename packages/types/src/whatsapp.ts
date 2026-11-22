import { z } from "zod";

// WhatsApp number rules (PRD-006), kept free of other imports so auth.ts and users.ts can use them.


/** Default country when a number is typed without a country code. */
export const DEFAULT_COUNTRY_CALLING_CODE = "91";

/**
 * PRD-006: "a valid 10-digit Indian mobile number (international formats later)". Flip this to
 * true when international numbers are specified; the schemas below then accept any E.164 number.
 */
export const WHATSAPP_INTERNATIONAL_ENABLED = false;

export const WHATSAPP_FORMAT_HINT = "Enter a 10-digit Indian mobile number that starts with 6, 7, 8 or 9, e.g. 98765 43210";

/** The number in E.164 when it is acceptable under PRD-006 today, else null. */
export function acceptableWhatsappNumber(raw: string): string | null {
  const normalised = normaliseWhatsappNumber(raw);
  if (!normalised) return null;
  if (!WHATSAPP_INTERNATIONAL_ENABLED && !normalised.startsWith(`+${DEFAULT_COUNTRY_CALLING_CODE}`)) return null;
  return normalised;
}

/**
 * Normalises a typed number to E.164 ("+919876543210"), or returns null when it is not a usable
 * number. A bare 10-digit number starting 6-9 (also with a leading 0 or 91) is an Indian mobile;
 * anything else must start with "+" (or "00") and be 8-15 digits, the E.164 limit. Indian
 * numbers (+91) must still be a valid mobile. Spaces, dashes, dots and brackets are ignored.
 */
export function normaliseWhatsappNumber(raw: string): string | null {
  const trimmed = raw.trim();
  if (!/^\+?[\d\s\-.()]+$/.test(trimmed)) return null;
  let digits = trimmed.replace(/\D/g, "");
  let international = trimmed.startsWith("+");
  if (!international && digits.startsWith("00")) {
    digits = digits.slice(2);
    international = true;
  }
  const indianMobile = /^[6-9]\d{9}$/;
  if (!international) {
    if (indianMobile.test(digits)) return `+${DEFAULT_COUNTRY_CALLING_CODE}${digits}`;
    if (digits.length === 11 && digits.startsWith("0") && indianMobile.test(digits.slice(1))) {
      return `+${DEFAULT_COUNTRY_CALLING_CODE}${digits.slice(1)}`;
    }
    if (digits.length === 12 && digits.startsWith(DEFAULT_COUNTRY_CALLING_CODE) && indianMobile.test(digits.slice(2))) {
      return `+${digits}`;
    }
    return null;
  }
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  if (digits.startsWith(DEFAULT_COUNTRY_CALLING_CODE) && !indianMobile.test(digits.slice(2))) return null;
  return `+${digits}`;
}

/** Optional number: blank means "not given"; anything else must be an Indian mobile (PRD-006). Output is E.164. */
export const OptionalWhatsappNumberSchema = z
  .string()
  .max(40)
  .optional()
  .transform((value, ctx): string | undefined => {
    if (value === undefined || value.trim() === "") return undefined;
    const normalised = acceptableWhatsappNumber(value);
    if (!normalised) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: WHATSAPP_FORMAT_HINT });
      return z.NEVER;
    }
    return normalised;
  });


/** A required number (PRD-003): same rule, but blank is an error. Output is E.164. */
export const RequiredWhatsappNumberSchema = z
  .string({ required_error: "Enter your WhatsApp number" })
  .max(40)
  .transform((value, ctx): string => {
    const normalised = value.trim() === "" ? null : acceptableWhatsappNumber(value);
    if (!normalised) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: value.trim() === "" ? "Enter your WhatsApp number" : WHATSAPP_FORMAT_HINT });
      return z.NEVER;
    }
    return normalised;
  });
