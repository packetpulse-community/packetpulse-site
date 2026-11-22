import { LOCALES, type LocaleCode } from "./locales";

// Dates, numbers and money (Document 2 section 11.3), following the chosen language through Intl.
// Both shipped locales use Indian digit grouping (12,50,000). Latin digits are used in Hindi too: that
// is what hi-IN gives and what Indian users expect in product UI.

/** Interview and event times are shown in India time unless a zone is given; the zone is always printed. */
export const DEFAULT_TIME_ZONE = "Asia/Kolkata";
const ZONE_NAMES: Readonly<Record<string, string>> = { "Asia/Kolkata": "IST", UTC: "UTC" };

function intlTag(locale: LocaleCode): string {
  return LOCALES[locale].intl;
}

function asDate(value: Date | string | number): Date {
  return value instanceof Date ? value : new Date(value);
}

function zoneName(date: Date, timeZone: string, locale: LocaleCode): string {
  const known = ZONE_NAMES[timeZone];
  if (known) return known;
  const part = new Intl.DateTimeFormat(intlTag(locale), { timeZone, timeZoneName: "short" })
    .formatToParts(date)
    .find((p) => p.type === "timeZoneName");
  return part?.value ?? timeZone;
}

/** "17 Oct 2026" */
export function formatDate(value: Date | string | number, locale: LocaleCode, timeZone = DEFAULT_TIME_ZONE): string {
  return new Intl.DateTimeFormat(intlTag(locale), { day: "numeric", month: "short", year: "numeric", timeZone }).format(asDate(value));
}

/** "17 Oct 2026, 3:30 pm IST" (the zone is always shown). */
export function formatDateTime(value: Date | string | number, locale: LocaleCode, timeZone = DEFAULT_TIME_ZONE): string {
  const date = asDate(value);
  const text = new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone,
  }).format(date);
  return `${text} ${zoneName(date, timeZone, locale)}`;
}

/** 1250000 -> "12,50,000" */
export function formatNumber(value: number, locale: LocaleCode, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(intlTag(locale), options).format(value);
}

/** Large counts shortened (1.2k); show the full value (formatNumber) on hover or focus. Below 1,000 the number is exact. */
export function formatCompact(value: number, locale: LocaleCode): string {
  const abs = Math.abs(value);
  if (abs < 1000) return formatNumber(value, locale);
  const units: Array<[number, string]> = [
    [1_000_000_000, "B"],
    [1_000_000, "M"],
    [1_000, "k"],
  ];
  const [size, suffix] = units.find(([s]) => abs >= s)!;
  // One decimal, dropped when it is .0; truncated (not rounded up) so 999,999 never reads "1000k".
  const scaled = Math.floor((abs / size) * 10) / 10;
  return `${value < 0 ? "-" : ""}${formatNumber(scaled, locale, { maximumFractionDigits: 1 })}${suffix}`;
}

/** Rupee sign with Indian digit grouping: ₹12,50,000 */
export function formatRupees(value: number, locale: LocaleCode, options?: { fractionDigits?: number }): string {
  const digits = options?.fractionDigits ?? 0;
  return new Intl.NumberFormat(intlTag(locale), {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/** Annual pay in lakhs per annum: 1250000 -> "12.5" (the " LPA" wording comes from the message `format.lpa`). */
export function lakhsValue(annualRupees: number, locale: LocaleCode): string {
  return formatNumber(Math.round((annualRupees / 100_000) * 100) / 100, locale, { maximumFractionDigits: 2 });
}
