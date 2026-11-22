import { describe, expect, it, vi } from "vitest";
import { createTranslator, interpolate, localeCookie, readLocaleFromCookieString, warnMissingInDev } from "./translate";
import { parseLocale, DEFAULT_LOCALE, ENGLISH_MESSAGES } from "./locales";

describe("translator", () => {
  it("English is the default and unknown or missing codes fall back to it", () => {
    expect(DEFAULT_LOCALE).toBe("en");
    expect(parseLocale(undefined)).toBe("en");
    expect(parseLocale("xx")).toBe("en");
    expect(parseLocale("constructor")).toBe("en");
    expect(parseLocale("hi")).toBe("hi");
  });

  it("looks up a key and fills placeholders", () => {
    const t = createTranslator("en", ENGLISH_MESSAGES);
    expect(t("common.logOut")).toBe("Log out");
    expect(t("notifications.labelUnread", { count: 3 })).toBe("Notifications, 3 unread");
    expect(interpolate("a {x} b {y}", { x: 1 })).toBe("a 1 b {y}");
  });

  it("falls back to English for a key a language lacks and reports it", () => {
    const onMissing = vi.fn();
    const t = createTranslator("hi", { "common.logOut": "लॉग आउट" }, onMissing);
    expect(t("common.logOut")).toBe("लॉग आउट");
    expect(t("common.dashboard")).toBe("Dashboard");
    expect(onMissing).toHaveBeenCalledWith("hi", "common.dashboard");
    expect(onMissing).toHaveBeenCalledTimes(1);
  });

  it("dynamic keys fall back to English, then to the given text", () => {
    const t = createTranslator("hi", {}, () => {});
    expect(t.dynamic("nav.item.home", "x")).toBe("Home");
    expect(t.dynamic("nav.item.nope", "Fallback")).toBe("Fallback");
  });

  it("logs a missing key once in development", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    warnMissingInDev("hi", "only.once");
    warnMissingInDev("hi", "only.once");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]![0])).toContain("only.once");
    warn.mockRestore();
  });

  it("the cookie is readable by the server and round-trips", () => {
    const cookie = localeCookie("hi");
    expect(cookie).toMatch(/^pp-locale=hi; Path=\/; Max-Age=31536000; SameSite=Lax$/);
    expect(cookie).not.toMatch(/HttpOnly/i);
    expect(readLocaleFromCookieString(`a=b; ${cookie.split(";")[0]}; c=d`)).toBe("hi");
    expect(readLocaleFromCookieString("pp-locale=klingon")).toBe("en");
    expect(readLocaleFromCookieString("")).toBe("en");
  });
});
