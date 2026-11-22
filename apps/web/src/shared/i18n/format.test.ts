import { describe, expect, it } from "vitest";
import { formatCompact, formatDate, formatDateTime, formatNumber, formatRupees, lakhsValue } from "./format";

// Document 2 section 11.3.
describe("formatters", () => {
  const when = new Date("2026-10-17T10:00:00Z"); // 15:30 in India

  it('dates read "17 Oct 2026, 3:30 pm IST" in English', () => {
    expect(formatDate(when, "en")).toBe("17 Oct 2026");
    expect(formatDateTime(when, "en")).toBe("17 Oct 2026, 3:30 pm IST");
  });

  it("other zones are named, never hidden", () => {
    expect(formatDateTime(when, "en", "UTC")).toMatch(/10:00 am UTC$/);
  });

  it("Hindi dates follow the language and still show the zone", () => {
    const text = formatDateTime(when, "hi");
    expect(text).toMatch(/2026/);
    expect(text).toMatch(/IST$/);
    expect(text).not.toBe(formatDateTime(when, "en"));
  });

  it("numbers use Indian digit grouping in both languages", () => {
    expect(formatNumber(1250000, "en")).toBe("12,50,000");
    expect(formatNumber(1250000, "hi")).toBe("12,50,000");
  });

  it("money is the rupee sign with Indian grouping", () => {
    expect(formatRupees(1250000, "en").replace(/\s/g, "")).toBe("₹12,50,000");
    expect(formatRupees(1250000, "hi").replace(/\s/g, "")).toBe("₹12,50,000");
    expect(formatRupees(1999.5, "en", { fractionDigits: 2 }).replace(/\s/g, "")).toBe("₹1,999.50");
  });

  it("annual pay is shown in lakhs (12.5 LPA)", () => {
    expect(lakhsValue(1250000, "en")).toBe("12.5");
    expect(lakhsValue(800000, "en")).toBe("8");
    expect(lakhsValue(1234567, "en")).toBe("12.35");
  });

  it("large counts are shortened (1.2k) and small ones are exact", () => {
    expect(formatCompact(999, "en")).toBe("999");
    expect(formatCompact(1200, "en")).toBe("1.2k");
    expect(formatCompact(1000, "en")).toBe("1k");
    expect(formatCompact(999999, "en")).toBe("999.9k");
    expect(formatCompact(2_500_000, "en")).toBe("2.5M");
  });
});
