import { describe, expect, it } from "vitest";
import { ASSESSMENT_RULES } from "@packetpulse/types";
import { announcementFor, attemptsText, formatDuration, navigatorState, summarise, unansweredTitle, validityText } from "./attempt-logic";

describe("SCR-034 attempt logic", () => {
  it("announces the timer only when 10 minutes and 1 minute are crossed, not every second", () => {
    expect(ASSESSMENT_RULES.timerAnnounceAtSeconds).toEqual([600, 60]);
    expect(announcementFor(601, 600)).toBe("10 minutes left.");
    expect(announcementFor(61, 60)).toBe("1 minute left.");
    let spoken = 0;
    for (let t = 1800; t > 0; t--) if (announcementFor(t, t - 1)) spoken++;
    expect(spoken).toBe(2);
  });

  it("does not announce on load, when already below a threshold, or when time stays above it", () => {
    expect(announcementFor(null, 300)).toBeNull();
    expect(announcementFor(500, 499)).toBeNull();
    expect(announcementFor(59, 58)).toBeNull();
    expect(announcementFor(1200, 1199)).toBeNull();
  });

  it("announces once, for the lowest threshold, after a long gap in a background tab", () => {
    expect(announcementFor(700, 30)).toBe("1 minute left.");
  });

  it("lists unanswered and flagged questions for the review page", () => {
    const ids = ["a", "b", "c", "d"];
    const s = summarise(ids, {
      a: { selected: ["x"], flagged: false, revision: 1 },
      b: { selected: [], flagged: true, revision: 1 },
      c: { selected: ["y"], flagged: true, revision: 2 },
    });
    expect(s).toEqual({ total: 4, answered: 2, unanswered: [1, 3], flagged: [1, 2] });
    expect(navigatorState(undefined)).toBe("unanswered");
    expect(navigatorState({ selected: ["x"], flagged: false, revision: 1 })).toBe("answered");
    expect(navigatorState({ selected: ["x"], flagged: true, revision: 1 })).toBe("flagged");
  });

  it("uses the Document 3 sample copy for submitting with unanswered questions", () => {
    expect(unansweredTitle(3)).toBe("Submit with 3 questions unanswered?");
    expect(unansweredTitle(1)).toBe("Submit with 1 question unanswered?");
  });

  it("states the rules on the instructions page", () => {
    expect(attemptsText(3, 90, 2)).toBe("2 left (3 attempts in any 90 days)");
    expect(attemptsText(null, null, null)).toBe("Unlimited attempts");
    expect(validityText(24)).toContain("24 months");
    expect(validityText(null)).toBe("Does not expire");
    expect(formatDuration(5400)).toBe("1 hour 30 minutes");
    expect(formatDuration(600)).toBe("10 minutes");
    expect(formatDuration(7 * 86400)).toBe("7 days");
  });
});
