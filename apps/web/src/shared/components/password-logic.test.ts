import { describe, expect, it } from "vitest";
import { PASSWORD_BREACHED_MESSAGE, PasswordSchema, PASSWORD_TOO_SHORT_MESSAGE } from "@packetpulse/types";
import { createTranslator } from "@/shared/i18n/translate";
import { ENGLISH_MESSAGES } from "@/shared/i18n/locales";
import { localisePasswordMessage, newPasswordSchema, passwordLengthState, withLocalisedPasswordErrors } from "./password-logic";

// OPEN-13 / Document 1 section 10.9: "At least 12 characters ... no complexity rules".
const t = createTranslator("en", ENGLISH_MESSAGES);

describe("new password rules shown on screen", () => {
  it("11 characters is short, 12 is long enough, in both the shared schema and the screen schema", () => {
    for (const schema of [PasswordSchema, newPasswordSchema(t)]) {
      expect(schema.safeParse("abcdefghijk").success).toBe(false);
      expect(schema.safeParse("abcdefghijkl").success).toBe(true);
    }
    expect(passwordLengthState("abcdefghijk")).toBe("short");
    expect(passwordLengthState("abcdefghijkl")).toBe("ok");
    expect(passwordLengthState("")).toBe("empty");
  });

  it("asks for no uppercase letter, number or symbol", () => {
    expect(newPasswordSchema(t).safeParse("alllowercaseletters").success).toBe(true);
    expect(newPasswordSchema(t).safeParse("123456789012").success).toBe(true);
  });

  it("counts characters as people do and the limit in bytes as bcrypt does (72)", () => {
    expect(newPasswordSchema(t).safeParse("a".repeat(72)).success).toBe(true);
    expect(newPasswordSchema(t).safeParse("a".repeat(73)).success).toBe(false);
    expect(passwordLengthState("a".repeat(73))).toBe("tooLong");
    // 24 Devanagari letters are 24 characters and 72 bytes; one more is over.
    expect(passwordLengthState("अ".repeat(24))).toBe("ok");
    expect(passwordLengthState("अ".repeat(25))).toBe("tooLong");
    // 12 emoji are 12 characters (not 24 UTF-16 units) and 48 bytes.
    expect(passwordLengthState("😀".repeat(12))).toBe("ok");
    expect(passwordLengthState("😀".repeat(11))).toBe("short");
  });

  it("shows the three server password messages in the member's language and leaves others alone", () => {
    expect(localisePasswordMessage(PASSWORD_BREACHED_MESSAGE, t)).toBe(t("password.error.breached"));
    expect(localisePasswordMessage(PASSWORD_TOO_SHORT_MESSAGE, t)).toBe(t("password.error.short", { min: 12 }));
    expect(localisePasswordMessage("Something else", t)).toBe("Something else");
    const seen: string[] = [];
    const set = withLocalisedPasswordErrors(((_n: never, e: { message: string }) => void seen.push(e.message)) as never, t);
    (set as unknown as (n: string, e: { message: string }) => void)("password", { message: PASSWORD_BREACHED_MESSAGE });
    expect(seen).toEqual([t("password.error.breached")]);
  });
});
