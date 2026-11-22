import { ENGLISH_MESSAGES, parseLocale, type LocaleCode, type MessageKey, type Messages } from "./locales";

// Pure translation: no React, no browser, so it runs on the server, in the client and in tests.

export const LOCALE_COOKIE_NAME = "pp-locale";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** Cookie string for document.cookie. Readable by the server (layout.tsx), so the first paint is already in the chosen language. */
export function localeCookie(locale: LocaleCode): string {
  return `${LOCALE_COOKIE_NAME}=${locale}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax`;
}

export function readLocaleFromCookieString(cookieString: string | null | undefined): LocaleCode {
  const match = /(?:^|;\s*)pp-locale=([^;]*)/.exec(cookieString ?? "");
  return parseLocale(match?.[1]);
}

export type MessageParams = Readonly<Record<string, string | number>>;

/** Replaces {name} placeholders. A placeholder with no value is left visible rather than hidden. */
export function interpolate(template: string, params?: MessageParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole));
}

/** The {placeholders} a message uses, sorted (for the parity test). */
export function placeholdersOf(template: string): string[] {
  return [...new Set([...template.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!))].sort();
}

export type MissingKeyReporter = (locale: LocaleCode, key: string) => void;

/** Missing keys are logged in development only (once per locale and key); production stays quiet and shows English. */
const reported = new Set<string>();
export const warnMissingInDev: MissingKeyReporter = (locale, key) => {
  if (process.env.NODE_ENV === "production") return;
  const id = `${locale}:${key}`;
  if (reported.has(id)) return;
  reported.add(id);
  console.warn(`[i18n] "${key}" is missing in "${locale}", showing English.`);
};

export interface Translator {
  readonly locale: LocaleCode;
  /** Typed key: a typo is a compile error. Falls back to English, then to the key itself. */
  (key: MessageKey, params?: MessageParams): string;
  /** For keys built at run time (nav ids, route titles). Falls back to English, then to `fallback`. */
  dynamic(key: string, fallback: string, params?: MessageParams): string;
  has(key: string): boolean;
}

export function createTranslator(
  locale: LocaleCode,
  messages: Messages = ENGLISH_MESSAGES,
  onMissing: MissingKeyReporter = warnMissingInDev,
): Translator {
  const lookup = (key: string): string | undefined => {
    if (Object.prototype.hasOwnProperty.call(messages, key)) return messages[key];
    if (locale !== "en") onMissing(locale, key);
    return Object.prototype.hasOwnProperty.call(ENGLISH_MESSAGES, key) ? ENGLISH_MESSAGES[key] : undefined;
  };
  const t = ((key: MessageKey, params?: MessageParams) => interpolate(lookup(key) ?? key, params)) as Translator;
  (t as { locale: LocaleCode }).locale = locale;
  t.dynamic = (key, fallback, params) => interpolate(lookup(key) ?? fallback, params);
  t.has = (key) => Object.prototype.hasOwnProperty.call(messages, key) || Object.prototype.hasOwnProperty.call(ENGLISH_MESSAGES, key);
  return t;
}

export { parseLocale };
