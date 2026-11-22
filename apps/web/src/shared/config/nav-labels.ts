import type { NavItem, NavSection } from "./navigation";
import type { Translator } from "@/shared/i18n/translate";

// Navigation labels live in the message files under nav.item.<id>, nav.group.<id> and nav.mobileLabel.<id>.
// The English text in navigation.ts stays as the fallback, and navigation.test.ts asserts every id has a message.

export function navItemLabel(t: Translator, item: Pick<NavItem, "id" | "label">): string {
  return t.dynamic(`nav.item.${item.id}`, item.label);
}

/** The short bottom-bar label ("Learn" for Resources), falling back to the full label. */
export function navMobileLabel(t: Translator, item: Pick<NavItem, "id" | "label" | "mobileLabel">): string {
  return item.mobileLabel ? t.dynamic(`nav.mobileLabel.${item.id}`, item.mobileLabel) : navItemLabel(t, item);
}

export function navSectionLabel(t: Translator, section: Pick<NavSection, "id" | "label">): string {
  return t.dynamic(`nav.group.${section.id}`, section.label);
}
