"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ENGLISH_MESSAGES, LOCALES, DEFAULT_LOCALE, type LocaleCode, type Messages } from "./locales";
import { createTranslator, type Translator } from "./translate";
import * as fmt from "./format";

interface I18nValue {
  locale: LocaleCode;
  t: Translator;
  /** Text for the polite live region after the language was changed ("" until then). */
  announcement: string;
}

const defaultValue: I18nValue = { locale: DEFAULT_LOCALE, t: createTranslator(DEFAULT_LOCALE, ENGLISH_MESSAGES), announcement: "" };
const I18nContext = createContext<I18nValue>(defaultValue);

/**
 * Gives client components the language the server rendered with (root layout reads the cookie), so server
 * and client markup agree and nothing flashes. Without a provider (tests, isolated components) everything is English.
 * When the language changes after first render, the new language names the change in an aria-live region.
 */
export function I18nProvider({ locale, messages, children }: { locale: LocaleCode; messages?: Messages; children: React.ReactNode }) {
  const t = useMemo(() => createTranslator(locale, messages ?? ENGLISH_MESSAGES), [locale, messages]);
  const [announcement, setAnnouncement] = useState("");
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setAnnouncement(t("language.changed", { language: LOCALES[locale].nativeName }));
  }, [locale, t]);

  const value = useMemo(() => ({ locale, t, announcement }), [locale, t, announcement]);
  return (
    <I18nContext.Provider value={value}>
      {children}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only" data-testid="language-announcer">
        {announcement}
      </div>
    </I18nContext.Provider>
  );
}

/** Typed translate function: `const t = useT(); t("common.logOut")`. */
export function useT(): Translator {
  return useContext(I18nContext).t;
}

export function useLocale(): LocaleCode {
  return useContext(I18nContext).locale;
}

/** Date, number and money formatters bound to the current language. */
export function useFormatters() {
  const locale = useLocale();
  const t = useT();
  return useMemo(
    () => ({
      date: (v: Date | string | number, tz?: string) => fmt.formatDate(v, locale, tz),
      dateTime: (v: Date | string | number, tz?: string) => fmt.formatDateTime(v, locale, tz),
      number: (v: number, o?: Intl.NumberFormatOptions) => fmt.formatNumber(v, locale, o),
      compact: (v: number) => fmt.formatCompact(v, locale),
      rupees: (v: number, o?: { fractionDigits?: number }) => fmt.formatRupees(v, locale, o),
      /** Annual pay as "12.5 LPA". */
      lpa: (annualRupees: number) => t("format.lpa", { value: fmt.lakhsValue(annualRupees, locale) }),
    }),
    [locale, t],
  );
}
