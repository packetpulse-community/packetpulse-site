import { describe, expect, it } from "vitest";
import { ENGLISH_MESSAGES, LOCALES, LOCALE_CODES, type LocaleCode, type Messages } from "./locales";
import { placeholdersOf } from "./translate";
import { NAV_ITEMS, NAV_GROUP_LABELS, navigationFor } from "@/shared/config/navigation";
import { ROUTE_TITLES, crumbSlug } from "@/shared/components/breadcrumbs-logic";

// TEST-045 (part): every language has exactly the keys English has, with the same {placeholders}, and the keys the
// shell builds at run time (nav ids, crumb titles, create commands) all exist.
async function messagesOf(code: LocaleCode) {
  return LOCALES[code].load() as Promise<Messages>;
}

describe("locale registry parity", () => {
  it("ships English and Hindi, English first and default", () => {
    expect(LOCALE_CODES).toEqual(expect.arrayContaining(["en", "hi"]));
    expect(LOCALE_CODES[0]).toBe("en");
  });

  for (const code of LOCALE_CODES) {
    it(`${code} has exactly the keys of English`, async () => {
      const messages = await messagesOf(code);
      const en = Object.keys(ENGLISH_MESSAGES).sort();
      expect(Object.keys(messages).sort()).toEqual(en);
    });

    it(`${code} keeps every {placeholder} English uses and has no empty message`, async () => {
      const messages = await messagesOf(code);
      for (const [key, english] of Object.entries(ENGLISH_MESSAGES)) {
        expect(messages[key]?.trim(), `${code}:${key} is empty`).toBeTruthy();
        expect(placeholdersOf(messages[key]!), `${code}:${key} placeholders`).toEqual(placeholdersOf(english));
      }
    });

    it(`${code} has valid metadata`, () => {
      const def = LOCALES[code];
      expect(def.code).toBe(code);
      expect(["ltr", "rtl"]).toContain(def.dir);
      expect(def.nativeName.length).toBeGreaterThan(0);
      expect(() => new Intl.NumberFormat(def.intl)).not.toThrow();
    });
  }
});

describe("run-time keys the shell builds exist in English", () => {
  const keys = new Set(Object.keys(ENGLISH_MESSAGES));
  it("every navigation item and group", () => {
    for (const item of NAV_ITEMS) {
      expect(keys.has(`nav.item.${item.id}`), `nav.item.${item.id}`).toBe(true);
      expect(ENGLISH_MESSAGES[`nav.item.${item.id}`], `English text of ${item.id}`).toBe(item.label);
      if (item.mobileLabel) expect(keys.has(`nav.mobileLabel.${item.id}`), `nav.mobileLabel.${item.id}`).toBe(true);
    }
    for (const group of Object.keys(NAV_GROUP_LABELS)) expect(keys.has(`nav.group.${group}`), `nav.group.${group}`).toBe(true);
  });

  it("every breadcrumb title", () => {
    for (const [path, route] of Object.entries(ROUTE_TITLES)) {
      expect(keys.has(`crumb.${crumbSlug(route.label)}`), `${path} -> crumb.${crumbSlug(route.label)}`).toBe(true);
    }
  });

  it("every palette entry has its label and group message", () => {
    const admin = { id: "a", firstName: "A", lastName: "B", roles: ["super_admin"], permissions: [], isApproved: true, emailVerified: true };
    const entries = navigationFor(admin as never).palette;
    expect(entries.length).toBeGreaterThan(0);
    for (const e of entries) {
      expect(keys.has(e.labelKey), e.labelKey).toBe(true);
      expect(keys.has(e.groupKey), e.groupKey).toBe(true);
    }
  });

  it("every role", () => {
    for (const role of ["super_admin", "admin", "moderator", "instructor", "mentor", "recruiter", "member"]) expect(keys.has(`role.${role}`)).toBe(true);
  });
});
