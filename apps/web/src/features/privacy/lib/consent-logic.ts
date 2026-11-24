import {
  CONSENT_PURPOSE_META,
  REQUIRED_CONSENT_PURPOSES,
  type ConsentAcceptance,
  type ConsentHistoryEntry,
  type ConsentPolicyView,
  type ConsentPurpose,
  type MyConsentItem,
} from "@packetpulse/types";
import { createTranslator, type Translator } from "@/shared/i18n/translate";
import { formatDateTime } from "@/shared/i18n/format";
import type { LocaleCode } from "@/shared/i18n/locales";

// Pure helpers for the consent step and the consent centre (TASK-025), kept out of the components
// so they can be unit tested.

export type RegistrationTicks = Partial<Record<ConsentPurpose, boolean>>;

/** Required policies the member has not ticked yet, in the order they are shown. */
export function missingRequired(policies: readonly ConsentPolicyView[], ticks: RegistrationTicks): ConsentPurpose[] {
  return REQUIRED_CONSENT_PURPOSES.filter((p) => policies.some((x) => x.purpose === p) && !ticks[p]);
}

/** The accepted versions to send: exactly the ticked policies, at the version that was on screen. */
export function buildRegistrationConsents(policies: readonly ConsentPolicyView[], ticks: RegistrationTicks): ConsentAcceptance[] {
  return policies.filter((p) => ticks[p.purpose]).map((p) => ({ purpose: p.purpose, policyVersion: p.version }));
}

export function missingRequiredMessage(missing: readonly ConsentPurpose[]): string {
  if (missing.length === 0) return "";
  const names = missing.map((p) => CONSENT_PURPOSE_META[p].label);
  return `Accept the ${names.join(" and the ")} to create an account`;
}

const english = createTranslator("en");

/** "17 Oct 2026, 3:30 pm IST" through the shared formatter (Document 2 section 11.3). */
export function formatConsentTime(iso: string | null, locale: LocaleCode = "en"): string {
  if (!iso) return "";
  return Number.isNaN(new Date(iso).getTime()) ? "" : formatDateTime(iso, locale);
}

export function statusText(item: Pick<MyConsentItem, "status" | "outdated" | "acceptedVersion" | "changedAt">, t: Translator = english): string {
  const when = formatConsentTime(item.changedAt, t.locale);
  if (item.status === "not_given") return t("privacy.status.notGiven");
  if (item.status === "withdrawn") return when ? t("privacy.status.withdrawnOn", { when }) : t("privacy.status.withdrawn");
  const base = when ? t("privacy.status.acceptedOn", { when }) : t("privacy.status.accepted");
  return item.outdated ? t("privacy.status.acceptedOutdated", { base, version: String(item.acceptedVersion) }) : t("privacy.status.acceptedVersion", { base, version: String(item.acceptedVersion) });
}

export function historyText(entry: Pick<ConsentHistoryEntry, "action" | "policyVersion" | "source">, t: Translator = english): string {
  return t(`privacy.history.${entry.action}.${entry.source}`, { version: String(entry.policyVersion) });
}
