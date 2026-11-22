"use client";

import { useId } from "react";
import { useRouter } from "next/navigation";
import { Globe } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { LOCALES, LOCALE_CODES, parseLocale, type LocaleCode } from "./locales";
import { localeCookie } from "./translate";
import { useLocale, useT } from "./I18nProvider";

/** Writes the choice and the document attributes at once; the server re-renders from the cookie right after. */
export function applyLocale(locale: LocaleCode, root: HTMLElement = document.documentElement, cookieTarget: { cookie: string } = document): void {
  cookieTarget.cookie = localeCookie(locale);
  const def = LOCALES[locale];
  root.setAttribute("lang", def.code);
  root.setAttribute("dir", def.dir);
  root.setAttribute("data-script", def.script);
}

/**
 * Language switch (PRD-048, DEC-028). A native, labelled <select>: operable by keyboard and screen reader with no
 * extra code, scales to any number of languages, and each option is written in its own language so a person who
 * cannot read the current one can still find theirs. The visible label is hidden on small screens (the globe icon
 * and the accessible name stay); the control never has a fixed width (Document 2 section 12).
 * The change is announced by I18nProvider's live region once the page has re-rendered in the new language.
 */
export function LanguageSwitch({ className, showLabel = false }: { className?: string; showLabel?: boolean }) {
  const locale = useLocale();
  const t = useT();
  const router = useRouter();
  const id = useId();

  function onChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const next = parseLocale(e.target.value);
    applyLocale(next);
    // The cookie is read by the root layout, so every server component re-renders in the new language.
    router.refresh();
  }

  return (
    <div
      className={cn(
        "relative inline-flex min-h-9 items-center gap-1.5 rounded-grove-control border border-border bg-surface px-2 text-sm text-text-secondary [@media(pointer:coarse)]:min-h-11",
        "focus-within:ring-[3px] focus-within:ring-grove-focus focus-within:ring-offset-1 focus-within:ring-offset-background",
        className,
      )}
    >
      <Globe aria-hidden="true" className="h-4 w-4 shrink-0" />
      <label htmlFor={id} className={cn("font-medium", !showLabel && "sr-only")}>
        {t("language.label")}
      </label>
      <select
        id={id}
        value={locale}
        onChange={onChange}
        className="min-h-9 max-w-[9rem] cursor-pointer appearance-auto truncate bg-transparent py-1 text-sm font-medium text-text outline-none [@media(pointer:coarse)]:min-h-11"
      >
        {LOCALE_CODES.map((code) => (
          <option key={code} value={code} lang={LOCALES[code].code}>
            {LOCALES[code].nativeName}
          </option>
        ))}
      </select>
    </div>
  );
}
