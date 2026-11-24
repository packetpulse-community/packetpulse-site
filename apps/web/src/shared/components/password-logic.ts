import { z } from "zod";
import {
  PASSWORD_BREACHED_MESSAGE,
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN_LENGTH,
  PASSWORD_TOO_LONG_MESSAGE,
  PASSWORD_TOO_SHORT_MESSAGE,
  passwordBytes,
  passwordLength,
} from "@packetpulse/types";
import type { Translator } from "@/shared/i18n";

// The new-password rules as the screens show them (OPEN-13, Document 1 section 10.9): at least 12 characters,
// at most 72 bytes (bcrypt reads no more, so a longer password is refused, never cut), no composition rules,
// and a known-breach check made by the server. The numbers come from @packetpulse/types, the same constants the
// API validates with, so the helper and the server cannot disagree.

export type PasswordLengthState = "empty" | "short" | "ok" | "tooLong";

export function passwordLengthState(password: string): PasswordLengthState {
  if (password.length === 0) return "empty";
  if (passwordBytes(password) > PASSWORD_MAX_BYTES) return "tooLong";
  return passwordLength(password) >= PASSWORD_MIN_LENGTH ? "ok" : "short";
}

/** Zod schema for a NEW password with the messages in the member's language. */
export function newPasswordSchema(t: Translator) {
  return z
    .string()
    .refine((v) => passwordLength(v) >= PASSWORD_MIN_LENGTH, { message: t("password.error.short", { min: PASSWORD_MIN_LENGTH }) })
    .refine((v) => passwordBytes(v) <= PASSWORD_MAX_BYTES, { message: t("password.error.long", { max: PASSWORD_MAX_BYTES }) });
}

/**
 * The server answers in English. The three password messages it can give are known, so they are shown in the
 * member's language; any other message is shown as the server wrote it.
 */
export function localisePasswordMessage(message: string, t: Translator): string {
  if (message === PASSWORD_BREACHED_MESSAGE) return t("password.error.breached");
  if (message === PASSWORD_TOO_SHORT_MESSAGE) return t("password.error.short", { min: PASSWORD_MIN_LENGTH });
  if (message === PASSWORD_TOO_LONG_MESSAGE) return t("password.error.long", { max: PASSWORD_MAX_BYTES });
  return message;
}

/**
 * Wraps react-hook-form's setError so server field errors on a password field are shown in the member's language.
 * Pass the result to applyServerFormError in place of setError.
 */
export function withLocalisedPasswordErrors<S extends (name: never, error: { message: string }, options?: never) => void>(setError: S, t: Translator): S {
  const wrapped = (name: never, error: { message: string }, options?: never) => setError(name, { ...error, message: localisePasswordMessage(error.message, t) }, options);
  return wrapped as unknown as S;
}

/** Characters a person counts, for the live helper. */
export { passwordLength, passwordBytes, PASSWORD_MIN_LENGTH, PASSWORD_MAX_BYTES };

/** The hint under every new-password field: the rule, that nothing else is required, and the honest maximum. */
export function passwordHint(t: Translator): string {
  return t("password.hint", { min: PASSWORD_MIN_LENGTH, max: PASSWORD_MAX_BYTES });
}
