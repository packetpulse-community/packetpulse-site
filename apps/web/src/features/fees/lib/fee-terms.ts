// The placement-fee terms the public Fees page states. Every value is quoted from Document 1 and kept in one place so a
// test can assert it (CLAUDE.md s3: "for rules with numbers ... a test that asserts the document's value").
//
// Sources: PRD-038 (percentage, range, invoice timing, nothing owed), PRD-037 (where the fee is shown, declaration,
// second confirmation), Doc 1 s10.5 (safeguards, refund window, dispute route; "counsel confirms them for each region
// before the fee is switched on"), s10.8 (prices: "No prices are invented here"; the owner sets them, OPEN-09).
export const FEE_TERMS = {
  /** PRD-038: "default 1%". */
  defaultPercent: 1,
  /** PRD-038: "configurable from 0.1% to 5%". */
  minPercent: 0.1,
  maxPercent: 5,
  /** PRD-038: "due in 15 days" (status: Proposed for the timing). */
  invoiceDueDays: 15,
  /** Doc 1 s10.5: "full refund if employment ends within 30 days of joining and 50% within 90 days". */
  refundFullWithinDays: 30,
  refundHalfWithinDays: 90,
  refundHalfPercent: 50,
  /** Doc 1 s10.5: "a dispute route with a reply in 5 working days". */
  disputeReplyWorkingDays: 5,
  /** Doc 2 s11.3 uses 12,50,000 (12.5 LPA) as its money-format example; used here as the worked example only. */
  exampleAnnualOffer: 1_250_000,
} as const;

/** Whole rupees owed for a percentage of an annual offer. Basis points keep 0.1% exact (no floating point drift). */
export function placementFee(annualOffer: number, percent: number): number {
  const basisPoints = Math.round(percent * 100);
  return Math.round((annualOffer * basisPoints) / 10_000);
}

/** Rupee sign with Indian digit grouping (Doc 2 s11.3): 12,50,000. */
export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

/** Annual pay as lakhs per annum (Doc 2 s11.3): 12.5 LPA. */
export function formatLpa(amount: number): string {
  return `${(amount / 100_000).toLocaleString("en-IN", { maximumFractionDigits: 2 })} LPA`;
}

/** The worked example rows: the lowest allowed percentage, the default and the highest. */
export function workedExample(annualOffer: number = FEE_TERMS.exampleAnnualOffer) {
  return [FEE_TERMS.minPercent, FEE_TERMS.defaultPercent, FEE_TERMS.maxPercent].map((percent) => ({
    percent,
    isDefault: percent === FEE_TERMS.defaultPercent,
    fee: placementFee(annualOffer, percent),
  }));
}
