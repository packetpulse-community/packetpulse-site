import { describe, expect, it } from "vitest";
import {
  CANDIDATE_TYPE_DESCRIPTIONS,
  LINKEDIN_PATTERN,
  LinkedinSchema,
  READINESS_DISCLAIMER,
  REQUIRED_ITEMS,
  buildProfileSummary,
  candidateTypeFromLegacyLevel,
  isApplyBlocked,
  missingItems,
  normaliseLinkedinUrl,
  profileCompleteness,
  recruiterReadiness,
  requiredItemsFor,
  type MemberFacts,
} from "@packetpulse/types";
import { AboutSchema, ContactSchema, allDetailsSchema, isUnderAge, latestAdultBirthDate, toFormValues, workSchema } from "./details-schemas";

// PRD-002, PRD-003 (DEC-018), PRD-005, PRD-008, TEST-001, TEST-003: the rules the forms and the API
// share, asserted against the values the documents state.

const facts = (over: Partial<MemberFacts> = {}): MemberFacts => ({
  firstName: "Asha",
  lastName: "Test",
  emailVerified: true,
  candidateType: "fresher",
  candidateTypeConfirmed: true,
  dateOfBirth: "2000-01-01",
  yearsOfExperience: 0,
  domain: "networking",
  domainOther: null,
  targetRole: "Network Engineer",
  careerGoals: null,
  bio: null,
  skillCount: 1,
  linkedin: "https://www.linkedin.com/in/asha-test",
  whatsappNumber: "+919876543210",
  currentCompany: null,
  currentCtc: null,
  noticePeriodDays: null,
  resume: { hasCurrent: false, ready: false, pendingSuggestions: 0 },
  ...over,
});

describe("PRD-003 required fields per Fresher and Experienced", () => {
  it("everyone: name, date of birth, years of experience, domain, role, a skill, LinkedIn, verified email, WhatsApp", () => {
    expect(requiredItemsFor("fresher").sort()).toEqual(
      ["candidateType", "name", "emailVerified", "dateOfBirth", "yearsOfExperience", "domain", "targetRole", "skills", "linkedin", "whatsapp"].sort(),
    );
  });
  it("Experienced members also give current company, current CTC and notice period", () => {
    const extra = requiredItemsFor("experienced").filter((i) => !requiredItemsFor("fresher").includes(i));
    expect(extra.sort()).toEqual(["currentCompany", "currentCtc", "noticePeriod"]);
    expect(REQUIRED_ITEMS).toContain("currentCtc");
  });
  it("lists exactly what is missing, in the order the flow asks (TEST-003)", () => {
    expect(missingItems(facts())).toEqual([]);
    expect(isApplyBlocked(facts())).toBe(false);
    const empty = facts({ candidateType: null, dateOfBirth: null, yearsOfExperience: null, domain: null, targetRole: null, skillCount: 0, linkedin: null, whatsappNumber: null });
    expect(missingItems(empty)).toEqual(["candidateType", "dateOfBirth", "yearsOfExperience", "domain", "targetRole", "skills", "linkedin", "whatsapp"]);
    expect(isApplyBlocked(empty)).toBe(true);
    expect(missingItems(facts({ candidateType: "experienced" }))).toEqual(["currentCompany", "currentCtc", "noticePeriod"]);
    // 0 is a real answer for years, CTC and notice period; it is not "missing"
    expect(missingItems(facts({ candidateType: "experienced", currentCompany: "X Co", currentCtc: 0, noticePeriodDays: 0 }))).toEqual([]);
  });
  it("'Other' needs the member's own words; an invalid LinkedIn counts as missing; an unverified email blocks", () => {
    expect(missingItems(facts({ domain: "other" }))).toEqual(["domain"]);
    expect(missingItems(facts({ domain: "other", domainOther: "Satellite" }))).toEqual([]);
    expect(missingItems(facts({ linkedin: "https://example.com/in/asha" }))).toEqual(["linkedin"]);
    expect(missingItems(facts({ emailVerified: false }))).toEqual(["emailVerified"]);
  });
  it("a migration proposal is not the member's choice until confirmed", () => {
    const proposed = facts({ candidateTypeConfirmed: false });
    expect(missingItems(proposed)).toEqual(["candidateType"]);
    expect(buildProfileSummary(proposed)).toMatchObject({ candidateTypeNeedsConfirmation: true, applyBlocked: true });
  });
  it("owner decision: student maps to Fresher; junior, mid, senior and lead to Experienced", () => {
    expect(candidateTypeFromLegacyLevel("student")).toBe("fresher");
    for (const l of ["junior", "mid", "senior", "lead"] as const) expect(candidateTypeFromLegacyLevel(l)).toBe("experienced");
    expect(CANDIDATE_TYPE_DESCRIPTIONS.fresher).toMatch(/under 1 year.*intern.*student.*project work/i);
  });
});

describe("PRD-005 LinkedIn must match linkedin.com/in/name", () => {
  it.each([
    ["https://www.linkedin.com/in/asha-test", "https://www.linkedin.com/in/asha-test"],
    ["linkedin.com/in/asha-test/", "https://www.linkedin.com/in/asha-test"],
    ["http://in.linkedin.com/in/asha_test?trk=x", "https://www.linkedin.com/in/asha_test"],
    ["  LinkedIn.com/in/Asha-Test  ", "https://www.linkedin.com/in/Asha-Test"],
  ])("accepts %s", (input, stored) => {
    expect(normaliseLinkedinUrl(input)).toBe(stored);
    expect(LinkedinSchema.parse(input)).toBe(stored);
  });
  it.each(["", "asha", "linkedin.com/in/", "linkedin.com/in/ab", "linkedin.com/company/acme", "linkedin.com/pub/asha-test", "https://example.com/in/asha-test", "https://linkedin.com.evil.test/in/asha-test", "https://notlinkedin.com/in/asha-test"])(
    "rejects %j",
    (input) => {
      expect(normaliseLinkedinUrl(input)).toBeNull();
      expect(LinkedinSchema.safeParse(input).success).toBe(false);
    },
  );
  it("exports the pattern", () => expect(LINKEDIN_PATTERN.test("linkedin.com/in/asha")).toBe(true));
});

describe("the forms use the same rules (TEST-001)", () => {
  const about = { dateOfBirth: "1999-05-05", yearsOfExperience: "0", domain: "networking", domainOther: "" };
  it("about: a date of birth under 18, blank or impossible years, an unknown or empty domain are refused", () => {
    expect(AboutSchema.safeParse(about).success).toBe(true);
    expect(AboutSchema.parse({ ...about, yearsOfExperience: "7" }).yearsOfExperience).toBe(7);
    const young = new Date();
    young.setUTCFullYear(young.getUTCFullYear() - 17);
    const r = AboutSchema.safeParse({ ...about, dateOfBirth: young.toISOString().slice(0, 10) });
    expect(r.success).toBe(false);
    expect(isUnderAge(young.toISOString().slice(0, 10))).toBe(true);
    expect(isUnderAge("1999-05-05")).toBe(false);
    for (const bad of [{ yearsOfExperience: "" }, { yearsOfExperience: "-1" }, { yearsOfExperience: "61" }, { yearsOfExperience: "1.5" }, { domain: "" }, { domain: "nonsense" }, { dateOfBirth: "" }]) {
      expect(AboutSchema.safeParse({ ...about, ...bad }).success).toBe(false);
    }
    expect(AboutSchema.safeParse({ ...about, domain: "other", domainOther: "" }).success).toBe(false);
    expect(AboutSchema.safeParse({ ...about, domain: "other", domainOther: "Satellite" }).success).toBe(true);
  });
  it("the date input's max is exactly 18 years before today", () => {
    expect(latestAdultBirthDate(new Date("2026-11-22T10:00:00Z"))).toBe("2008-11-22");
    expect(isUnderAge("2008-11-22", new Date("2026-11-22T10:00:00Z"))).toBe(false);
    expect(isUnderAge("2008-11-23", new Date("2026-11-22T10:00:00Z"))).toBe(true);
  });
  it("work: company, CTC and notice period are required for Experienced only; goals stay optional", () => {
    const base = { targetRole: "Network Engineer", careerGoals: "" };
    expect(workSchema(false).safeParse(base).success).toBe(true);
    expect(workSchema(true).safeParse(base).success).toBe(false);
    const full = { ...base, currentCompany: "Example Networks", currentCtc: "1200000", noticePeriodDays: "60" };
    expect(workSchema(true).parse(full)).toMatchObject({ currentCtc: 1200000, noticePeriodDays: 60 });
    for (const bad of [{ currentCtc: "-1" }, { currentCtc: "100000001" }, { currentCtc: "12.5" }, { currentCtc: "" }, { noticePeriodDays: "366" }, { noticePeriodDays: "" }]) {
      expect(workSchema(true).safeParse({ ...full, ...bad }).success).toBe(false);
    }
    expect(workSchema(true).safeParse({ ...full, currentCtc: "0", noticePeriodDays: "0" }).success).toBe(true);
    expect(workSchema(false).safeParse({ ...base, careerGoals: "too short" }).success).toBe(false);
  });
  it("contact: LinkedIn and a 10-digit Indian mobile are both required", () => {
    expect(ContactSchema.parse({ linkedin: "linkedin.com/in/asha-test", whatsappNumber: "98765 43210" })).toEqual({
      linkedin: "https://www.linkedin.com/in/asha-test",
      whatsappNumber: "+919876543210",
    });
    expect(ContactSchema.safeParse({ linkedin: "", whatsappNumber: "98765 43210" }).success).toBe(false);
    expect(ContactSchema.safeParse({ linkedin: "linkedin.com/in/asha-test", whatsappNumber: "" }).success).toBe(false);
    expect(ContactSchema.safeParse({ linkedin: "linkedin.com/in/asha-test", whatsappNumber: "+44 7911 123456" }).success).toBe(false);
    expect(allDetailsSchema(false).safeParse({}).success).toBe(false);
  });
  it("saved values come back as the strings the form shows", () => {
    const form = toFormValues({
      dateOfBirth: "1999-05-05",
      yearsOfExperience: 0,
      domain: "other",
      domainOther: "Satellite",
      targetRole: "Role",
      careerGoals: null,
      currentCompany: null,
      currentCtc: 0,
      noticePeriodDays: null,
      linkedin: "https://www.linkedin.com/in/asha-test",
      whatsappNumber: "+919876543210",
    });
    expect(form).toMatchObject({ yearsOfExperience: "0", currentCtc: "0", noticePeriodDays: "", whatsappNumber: "9876543210", careerGoals: "" });
  });
});

describe("PRD-008 completeness and recruiter readiness are separate, and readiness is never a guarantee", () => {
  it("completeness counts the member's own details plus goals, bio and a resume", () => {
    const c = profileCompleteness(facts());
    expect(c).toMatchObject({ done: 8, total: 11, percent: 73 });
    expect(c.items.filter((i) => !i.required).map((i) => i.key)).toEqual(["careerGoals", "bio", "resume"]);
    expect(profileCompleteness(facts({ careerGoals: "Get my first role", bio: "Hello", resume: { hasCurrent: true, ready: true, pendingSuggestions: 0 } })).percent).toBe(100);
    expect(profileCompleteness(facts({ candidateType: "experienced" })).total).toBe(14);
  });
  it("readiness needs complete required details, a reviewed resume and a skill; it carries the disclaimer", () => {
    const ready = recruiterReadiness(facts({ resume: { hasCurrent: true, ready: true, pendingSuggestions: 0 } }));
    expect(ready.ready).toBe(true);
    expect(ready.disclaimer).toBe(READINESS_DISCLAIMER);
    expect(ready.disclaimer).toMatch(/not a promise or a guarantee of a job/);
    expect(recruiterReadiness(facts()).ready).toBe(false); // no resume
    expect(recruiterReadiness(facts({ resume: { hasCurrent: true, ready: true, pendingSuggestions: 2 } })).criteria[1]!.done).toBe(false);
    expect(recruiterReadiness(facts({ resume: { hasCurrent: true, ready: false, pendingSuggestions: 0 } })).ready).toBe(false); // parse failure: manual entry is fine, but not "reviewed"
    expect(recruiterReadiness(facts({ skillCount: 0, resume: { hasCurrent: true, ready: true, pendingSuggestions: 0 } })).ready).toBe(false);
  });
  it("the two results are different objects", () => {
    const s = buildProfileSummary(facts());
    expect(Object.keys(s.completeness)).not.toContain("ready");
    expect(Object.keys(s.readiness)).not.toContain("percent");
  });
});
