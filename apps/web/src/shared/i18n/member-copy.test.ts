import { describe, expect, it } from "vitest";
import enMembers from "./messages/members.en.json";
import hiMembers from "./messages/members.hi.json";
import { placeholdersOf } from "./translate";

// Document 2 section 11 (UX writing), checked on every member-facing message of the member modules:
//  - 11.2 product vocabulary: "Member, not User" and the other banned words below
//  - 11.1 voice: no exclamation marks except real milestones (none are used), no urgency or scarcity tricks
// Messages for staff-only screens (admin, moderation) are not in these files. The list is the single place to extend.
const BANNED: { word: RegExp; use: string }[] = [
  { word: /\busers?\b/i, use: "member" },
  { word: /\bcandidates?\b/i, use: "member (candidate is used only on recruiter screens)" },
  { word: /\bopenings?\b/i, use: "jobs (member) or positions (recruiter)" },
  { word: /\brequisitions?\b/i, use: "positions" },
  { word: /\bsubmissions?\b/i, use: "application (a lab submission is its own thing)" },
  { word: /\bcertified skills?\b/i, use: "verified skill" },
  { word: /\bproof\b/i, use: "evidence" },
  { word: /\bcommissions?\b/i, use: "placement fee" },
];
const URGENCY = [/\bhurry\b/i, /\blast chance\b/i, /\bonly \d+ left\b/i, /\bact now\b/i, /\blimited time\b/i];

const messages = Object.entries(enMembers as Record<string, string>);

describe("member-facing copy (Document 2 section 11)", () => {
  it("uses the product vocabulary", () => {
    const hits = messages.flatMap(([key, text]) => BANNED.filter((b) => b.word.test(text)).map((b) => `${key}: "${text}" (say: ${b.use})`));
    expect(hits).toEqual([]);
  });

  it("has no urgency or scarcity wording and no exclamation marks", () => {
    const hits = messages.filter(([, text]) => URGENCY.some((u) => u.test(text)) || text.includes("!")).map(([key, text]) => `${key}: ${text}`);
    expect(hits).toEqual([]);
  });

  it("buttons and actions start with a verb (section 11.1) on the keys that are actions", () => {
    const VERBS = /^(Save|Send|Post|Ask|Open|Go|Give|Accept|Withdraw|Confirm|Continue|Back|Cancel|Close|Clear|Remove|Discard|Try|Review|Read|Mark|Publish|Search|Add|Publish|Delete|Join|Get|Contribute|Become|Copy|Share|Download|View|Explore|Browse|Suggest|Change|Finish|Submit|Pin|Unpin|Lock|Unlock|Play|Pause|Sign|Log|Edit|Keep|Report)\b/;
    const actionKeys = messages.filter(([key]) => /\.(submit|save|action|button|accept|give|withdraw|confirm|finish|discard|send|publish)$/.test(key) || /\.empty\.action$/.test(key));
    const bad = actionKeys.filter(([, text]) => !VERBS.test(text)).map(([key, text]) => `${key}: ${text}`);
    expect(bad).toEqual([]);
  });

  it("error messages say what happened and what to do (no bare 'Error' or 'Failed')", () => {
    const errors = messages.filter(([key]) => /\.(failed|saveFailed)$/.test(key) || /\.error\.title$/.test(key));
    const bad = errors.filter(([, text]) => /^(error|failed|oops)\b/i.test(text) || text.trim().split(/\s+/).length < 4).map(([key, text]) => `${key}: ${text}`);
    expect(bad).toEqual([]);
  });

  it("keeps the product name untranslated and every placeholder in Hindi", () => {
    for (const [key, text] of messages) {
      const hi = (hiMembers as Record<string, string>)[key];
      expect(hi, key).toBeTruthy();
      expect(placeholdersOf(hi!), key).toEqual(placeholdersOf(text));
      if (text.includes("PacketPulse")) expect(hi, key).toContain("PacketPulse");
    }
  });
});
