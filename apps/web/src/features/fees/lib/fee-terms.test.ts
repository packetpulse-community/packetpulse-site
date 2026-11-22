import { describe, expect, it } from "vitest";
import { FEE_TERMS, formatLpa, formatRupees, placementFee, workedExample } from "./fee-terms";

// PRD-038, PRD-037, Doc 1 s10.5: the numbers the Fees page states.
describe("fee terms assert the documents' values", () => {
  it("PRD-038: default 1%, configurable from 0.1% to 5%, invoice due in 15 days", () => {
    expect(FEE_TERMS.defaultPercent).toBe(1);
    expect(FEE_TERMS.minPercent).toBe(0.1);
    expect(FEE_TERMS.maxPercent).toBe(5);
    expect(FEE_TERMS.invoiceDueDays).toBe(15);
  });
  it("Doc 1 s10.5: full refund within 30 days, 50% within 90 days, dispute reply in 5 working days", () => {
    expect(FEE_TERMS.refundFullWithinDays).toBe(30);
    expect(FEE_TERMS.refundHalfWithinDays).toBe(90);
    expect(FEE_TERMS.refundHalfPercent).toBe(50);
    expect(FEE_TERMS.disputeReplyWorkingDays).toBe(5);
  });
});

describe("worked example", () => {
  it("is a percentage of the annual offer, exact at 0.1%, 1% and 5%", () => {
    expect(placementFee(1_250_000, 1)).toBe(12_500);
    expect(placementFee(1_250_000, 0.1)).toBe(1_250);
    expect(placementFee(1_250_000, 5)).toBe(62_500);
    expect(workedExample().map((r) => [r.percent, r.fee, r.isDefault])).toEqual([
      [0.1, 1_250, false],
      [1, 12_500, true],
      [5, 62_500, false],
    ]);
  });
  it("uses rupee sign, Indian digit grouping and LPA (Doc 2 s11.3)", () => {
    expect(formatRupees(1_250_000)).toBe("₹12,50,000");
    expect(formatRupees(12_500)).toBe("₹12,500");
    expect(formatLpa(1_250_000)).toBe("12.5 LPA");
  });
});
