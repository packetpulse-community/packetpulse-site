import { cookies } from "next/headers";
import { LOCALE_COOKIE_NAME, createTranslator, type Translator } from "./translate";
import { loadMessages, parseLocale, type LocaleCode, type Messages } from "./locales";

/** The language of this request, from the pp-locale cookie (English when absent or unknown). */
export async function getLocale(): Promise<LocaleCode> {
  return parseLocale((await cookies()).get(LOCALE_COOKIE_NAME)?.value);
}

/** Server-component translator: `const t = await getT(); t("status.error.title")`. */
export async function getT(): Promise<Translator> {
  const { locale, messages } = await getLocaleAndMessages();
  return createTranslator(locale, messages);
}

/** Locale plus its messages, for the root layout to hand to the client provider. */
export async function getLocaleAndMessages(): Promise<{ locale: LocaleCode; messages: Messages }> {
  const locale = await getLocale();
  return { locale, messages: await loadMessages(locale) };
}
