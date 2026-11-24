// The locale registry (PRD-048, DEC-028, TASK-051; owner decision 22 Nov 2026: more than one other
// language, English the default).
//
// ADDING A LANGUAGE = one JSON file in ./messages (a copy of en.json, translated) + one entry below.
// Nothing else changes: the switch lists every entry, the cookie accepts it, <html lang dir> follow it
// and messages.test.ts fails until the new file has exactly the keys English has.
//
// English is imported statically because it is the fallback for every language and is always bundled. The other
// files are loaded on demand (`load`), so the browser only ever receives the language the server chose.
import enBase from "./messages/en.json";
// Member-module messages (community, notifications, profile, onboarding, skills, privacy, certificates,
// resources, recordings, blogs and the shared cards and stepper) live in their own files so that
// sessions working on other screens do not collide with them. They are merged here into one catalogue.
import enMembers from "./messages/members.en.json";
// Sign-in, Join, password and email-code screens, and the shared password field (OPEN-13).
import enAuth from "./messages/auth.en.json";

const en = { ...enBase, ...enMembers, ...enAuth };

export type Messages = Readonly<Record<string, string>>;

export interface LocaleDefinition {
  /** BCP 47 tag used for <html lang>. */
  readonly code: string;
  /** The language's own name, shown in the switch whatever the current language is. */
  readonly nativeName: string;
  /** Name in English, for logs and the owner. */
  readonly englishName: string;
  readonly dir: "ltr" | "rtl";
  /** The locale given to Intl for dates and numbers (Indian digit grouping, lakhs). */
  readonly intl: string;
  /** Writing system, used by CSS (Devanagari needs line height 1.6, Doc 2 section 5). */
  readonly script: "latin" | "devanagari";
  /** Loads this language's message file (code-split; the server passes the result to the provider). */
  readonly load: () => Promise<Messages>;
}

export const LOCALES = {
  en: { code: "en", nativeName: "English", englishName: "English", dir: "ltr", intl: "en-IN", script: "latin", load: async () => en },
  // Applied best suggestion, awaiting owner review: needs native review.
  hi: { code: "hi", nativeName: "हिन्दी", englishName: "Hindi", dir: "ltr", intl: "hi-IN", script: "devanagari", load: async () => ({ ...(await import("./messages/hi.json")).default, ...(await import("./messages/members.hi.json")).default, ...(await import("./messages/auth.hi.json")).default }) },
} as const satisfies Record<string, LocaleDefinition>;

export type LocaleCode = keyof typeof LOCALES;
/** Every key English defines. The other languages must define exactly these. */
export type MessageKey = keyof typeof en;

export const DEFAULT_LOCALE: LocaleCode = "en";
export const LOCALE_CODES = Object.keys(LOCALES) as LocaleCode[];
export const ENGLISH_MESSAGES: Messages = en;

export function isLocaleCode(value: unknown): value is LocaleCode {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(LOCALES, value);
}

/** Anything that is not a registered code falls back to English. */
export function parseLocale(raw: unknown): LocaleCode {
  return isLocaleCode(raw) ? raw : DEFAULT_LOCALE;
}

export function localeDefinition(code: LocaleCode): LocaleDefinition {
  return LOCALES[code];
}

export function loadMessages(code: LocaleCode): Promise<Messages> {
  return LOCALES[code].load();
}
