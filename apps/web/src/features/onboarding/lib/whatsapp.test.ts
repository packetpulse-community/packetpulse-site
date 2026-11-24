import { describe, expect, it } from "vitest";
import {
  ageOn,
  DateOfBirthSchema,
  normaliseWhatsappNumber,
  OptionalWhatsappNumberSchema,
  RegisterSchema,
  RequiredWhatsappNumberSchema,
  WHATSAPP_INTERNATIONAL_ENABLED,
} from "@packetpulse/types";

// TEST-001: the shared rules the registration and onboarding forms and the API all use.
describe("normaliseWhatsappNumber (PRD-006)", () => {
  it.each([
    ["9876543210", "+919876543210"],
    ["98765 43210", "+919876543210"],
    ["098765-43210", "+919876543210"],
    ["+91 98765 43210", "+919876543210"],
    ["919876543210", "+919876543210"],
    ["0091 9876543210", "+919876543210"],
    ["+44 7911 123456", "+447911123456"],
    ["+1 (415) 555-2671", "+14155552671"],
  ])("accepts %s as %s", (input, expected) => {
    expect(normaliseWhatsappNumber(input)).toBe(expected);
  });

  it.each(["12345", "5876543210", "+91 1234567890", "+0123456789", "abc", "98765 4321", "+1234567", "+1234567890123456", "98765x43210"])(
    "rejects %s",
    (input) => {
      expect(normaliseWhatsappNumber(input)).toBeNull();
    },
  );

  it("is optional where the form says so: blank means not given", () => {
    expect(OptionalWhatsappNumberSchema.parse(undefined)).toBeUndefined();
    expect(OptionalWhatsappNumberSchema.parse("  ")).toBeUndefined();
    expect(OptionalWhatsappNumberSchema.safeParse("nope").success).toBe(false);
  });

  it("PRD-006: the schemas take a valid 10-digit Indian mobile only; international formats come later", () => {
    expect(OptionalWhatsappNumberSchema.parse("98765 43210")).toBe("+919876543210");
    expect(RequiredWhatsappNumberSchema.parse("+91 98765 43210")).toBe("+919876543210");
    for (const bad of ["+44 7911 123456", "+1 (415) 555-2671", "5876543210", "98765 4321", "98765432101"]) {
      expect(OptionalWhatsappNumberSchema.safeParse(bad).success).toBe(false);
      expect(RequiredWhatsappNumberSchema.safeParse(bad).success).toBe(false);
    }
    expect(WHATSAPP_INTERNATIONAL_ENABLED).toBe(false);
  });

  it("PRD-003: the required schema refuses a blank number", () => {
    expect(RequiredWhatsappNumberSchema.safeParse("").success).toBe(false);
    expect(RequiredWhatsappNumberSchema.safeParse("   ").success).toBe(false);
    expect(RequiredWhatsappNumberSchema.safeParse(undefined).success).toBe(false);
  });
});

describe("age rules (PRD-004)", () => {
  const today = new Date("2026-11-21T10:00:00Z");
  it("counts whole years by calendar date", () => {
    expect(ageOn("2008-11-21", today)).toBe(18);
    expect(ageOn("2008-11-22", today)).toBe(17);
    expect(ageOn("2000-02-29", today)).toBe(26);
    // OPEN-20: 18 or older, checked from the date of birth, on the birthday itself.
    expect(ageOn("2008-11-21", today) >= 18).toBe(true);
    expect(ageOn("2008-11-22", today) >= 18).toBe(false);
  });
  it("rejects under-18, future, impossible and malformed dates", () => {
    const years = (n: number) => `${new Date().getUTCFullYear() - n}-01-01`;
    expect(DateOfBirthSchema.safeParse(years(30)).success).toBe(true);
    expect(DateOfBirthSchema.safeParse(years(10)).success).toBe(false);
    expect(DateOfBirthSchema.safeParse("2999-01-01").success).toBe(false);
    expect(DateOfBirthSchema.safeParse("2001-02-30").success).toBe(false);
    expect(DateOfBirthSchema.safeParse("01/02/2001").success).toBe(false);
    expect(DateOfBirthSchema.safeParse("1800-01-01").success).toBe(false);
  });
});

describe("RegisterSchema", () => {
  const base = {
    firstName: "A",
    lastName: "B",
    email: "a@example.com",
    password: "Passw0rd!2345",
    consents: [
      { purpose: "terms", policyVersion: 1 },
      { purpose: "privacy", policyVersion: 1 },
    ],
  };
  it("needs the 18+ confirmation", () => {
    expect(RegisterSchema.safeParse(base).success).toBe(false);
    expect(RegisterSchema.safeParse({ ...base, ageConfirmed: false }).success).toBe(false);
    expect(RegisterSchema.safeParse({ ...base, ageConfirmed: true }).success).toBe(true);
  });
  it("takes the Fresher or Experienced choice and a date of birth that must be 18 or older", () => {
    const ok = { ...base, ageConfirmed: true };
    expect(RegisterSchema.parse({ ...ok, candidateType: "fresher" }).candidateType).toBe("fresher");
    expect(RegisterSchema.safeParse({ ...ok, candidateType: "manager" }).success).toBe(false);
    const years = (n: number) => `${new Date().getUTCFullYear() - n}-01-01`;
    expect(RegisterSchema.safeParse({ ...ok, dateOfBirth: years(30) }).success).toBe(true);
    expect(RegisterSchema.safeParse({ ...ok, dateOfBirth: years(15) }).success).toBe(false);
  });
  it("normalises the optional number", () => {
    const parsed = RegisterSchema.parse({ ...base, ageConfirmed: true, whatsappNumber: "98765 43210" });
    expect(parsed.whatsappNumber).toBe("+919876543210");
  });
});
