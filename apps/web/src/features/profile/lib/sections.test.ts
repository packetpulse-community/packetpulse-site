import { describe, expect, it } from "vitest";
import { PROFILE_SECTIONS, parseProfileSection, profileSectionHref } from "./sections";

describe("profile sections (SCR-012)", () => {
  it("falls back to the overview for anything unknown", () => {
    expect(parseProfileSection(undefined)).toBe("overview");
    expect(parseProfileSection("nonsense")).toBe("overview");
    for (const s of PROFILE_SECTIONS) expect(parseProfileSection(s)).toBe(s);
  });
  it("links keep the overview at the plain path", () => {
    expect(profileSectionHref("overview")).toBe("/profile");
    expect(profileSectionHref("skills")).toBe("/profile?section=skills");
  });
});
