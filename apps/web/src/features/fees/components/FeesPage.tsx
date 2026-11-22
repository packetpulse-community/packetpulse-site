import Link from "next/link";
import { Check, FileText, Receipt, Scale } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/primitives/Alert";
import { StatusChip } from "@/shared/ui/primitives/StatusChip";
import { FEE_TERMS, formatLpa, formatRupees, workedExample } from "../lib/fee-terms";

// SCR-002 Fees (/fees): "Free, paid and fee table; worked example". DRAFT, built behind the `pages.fees` switch
// (owner decision 22 Nov 2026). Applied best suggestion, awaiting owner review: the whole page.
//
// Writing rules (Doc 2 s11): plain words, "Placement fee" (never commission or charge), no urgency, and NO prices are
// invented (OPEN-09: the owner sets them). Percentages, days and the refund window are quoted from PRD-037, PRD-038
// and Doc 1 s10.5; they are defaults and recommendations, and counsel confirms the safeguards before the fee is on.
const SAFEGUARDS = [
  "We charge only after you join a company. Never before an offer, and never for screening or forwarding.",
  "The fee never changes screening, ranking or forwarding. Staff cannot see whether you have agreed to a fee while they screen.",
  "Roles paid for by the employer are the default. A role where the candidate pays is marked clearly.",
  "The percentage is capped between 0.1% and 5%.",
  `If you have a dispute, we reply within ${FEE_TERMS.disputeReplyWorkingDays} working days.`,
  "Every payment comes with a GST invoice.",
] as const;

export function FeesPage() {
  const rows = workedExample();
  return (
    <div className="container flex flex-col gap-10 py-10 md:py-14">
      <PageHeader
        icon={Receipt}
        title="How fees work"
        description="What is free, what may cost money, and exactly when a placement fee applies. No prices are set yet."
        action={<StatusChip tone="warning">Draft</StatusChip>}
      />

      <Alert variant="grove-warning" role="note" data-testid="fees-draft-marker">
        <AlertTitle>This page is a draft</AlertTitle>
        <AlertDescription>
          Applied best suggestion, awaiting owner review. No placement fee is charged today and no payments exist in PacketPulse yet. The
          values below are defaults and recommendations, not prices. The safeguards are still to be confirmed by counsel for each region.
        </AlertDescription>
      </Alert>

      <section aria-labelledby="free-paid-title" className="flex flex-col gap-4">
        <h2 id="free-paid-title" className="text-section text-text">
          Free and paid
        </h2>
        <p className="max-w-[65ch] text-body text-text-secondary">
          Which items are free and which are paid is set by the owner, and no price has been set. When a price exists it will be shown
          including GST before you buy, with the breakdown on your receipt and invoice.
        </p>
        <div className="overflow-x-auto rounded-grove-card border border-border">
          <table className="w-full min-w-[32rem] border-collapse text-left text-small">
            <caption className="sr-only">What may cost money, who pays and when</caption>
            <thead className="bg-surface-subtle text-text">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">What</th>
                <th scope="col" className="px-4 py-3 font-semibold">Who pays</th>
                <th scope="col" className="px-4 py-3 font-semibold">When</th>
                <th scope="col" className="px-4 py-3 font-semibold">Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              <tr>
                <th scope="row" className="px-4 py-3 font-medium text-text">Priced learning content</th>
                <td className="px-4 py-3 text-text-secondary">You, if an item is priced</td>
                <td className="px-4 py-3 text-text-secondary">Before you start it, at checkout</td>
                <td className="px-4 py-3 text-text-secondary">Not set yet</td>
              </tr>
              <tr>
                <th scope="row" className="px-4 py-3 font-medium text-text">Placement fee</th>
                <td className="px-4 py-3 text-text-secondary">The employer by default; you, only on a role marked as candidate-paid</td>
                <td className="px-4 py-3 text-text-secondary">After you join the company</td>
                <td className="px-4 py-3 text-text-secondary">A percentage of the annual offer, see below</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="max-w-[65ch] text-small text-text-secondary">
          Refund policy we plan to publish for courses: a full refund within 7 days if less than 10% of a course was used; live sessions
          can be refunded up to 48 hours before the start.
        </p>
      </section>

      <section aria-labelledby="placement-title" className="flex flex-col gap-4">
        <h2 id="placement-title" className="text-section text-text">
          The placement fee, step by step
        </h2>
        <ol className="grid max-w-3xl list-decimal gap-3 pl-5 text-body text-text marker:font-mono marker:text-text-secondary">
          <li>The fee applies only to roles that carry it. It is shown on the role and on this page.</li>
          <li>When you apply, you tick a declaration and give explicit permission. Without both, you cannot apply to that role.</li>
          <li>If you get an offer, the exact amount is shown again and you confirm a second time before accepting.</li>
          <li>
            The invoice is created only after you join, and it is due in {FEE_TERMS.invoiceDueDays} days. If you decline the offer or
            withdraw your application, you owe nothing.
          </li>
        </ol>
      </section>

      <section aria-labelledby="fee-table-title" className="flex flex-col gap-4">
        <h2 id="fee-table-title" className="text-section text-text">
          Fee table
        </h2>
        <div className="overflow-x-auto rounded-grove-card border border-border">
          <table className="w-full min-w-[32rem] border-collapse text-left text-small">
            <caption className="sr-only">Placement fee terms</caption>
            <thead className="bg-surface-subtle text-text">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Term</th>
                <th scope="col" className="px-4 py-3 font-semibold">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              <tr>
                <th scope="row" className="px-4 py-3 font-medium text-text">Fee</th>
                <td className="px-4 py-3 text-text-secondary">
                  A percentage of the annual offer. Default <span className="font-mono tabular-nums">{FEE_TERMS.defaultPercent}%</span>, set per
                  role between <span className="font-mono tabular-nums">{FEE_TERMS.minPercent}%</span> and{" "}
                  <span className="font-mono tabular-nums">{FEE_TERMS.maxPercent}%</span>.
                </td>
              </tr>
              <tr>
                <th scope="row" className="px-4 py-3 font-medium text-text">When it is charged</th>
                <td className="px-4 py-3 text-text-secondary">
                  Only after you join. The invoice is due in <span className="font-mono tabular-nums">{FEE_TERMS.invoiceDueDays}</span> days.
                </td>
              </tr>
              <tr>
                <th scope="row" className="px-4 py-3 font-medium text-text">If an offer is declined or an application is withdrawn</th>
                <td className="px-4 py-3 text-text-secondary">You owe nothing.</td>
              </tr>
              <tr>
                <th scope="row" className="px-4 py-3 font-medium text-text">Refund</th>
                <td className="px-4 py-3 text-text-secondary">
                  A full refund if employment ends within <span className="font-mono tabular-nums">{FEE_TERMS.refundFullWithinDays}</span> days of
                  joining, and <span className="font-mono tabular-nums">{FEE_TERMS.refundHalfPercent}%</span> within{" "}
                  <span className="font-mono tabular-nums">{FEE_TERMS.refundHalfWithinDays}</span> days. This is our recommendation, to be
                  confirmed.
                </td>
              </tr>
              <tr>
                <th scope="row" className="px-4 py-3 font-medium text-text">Dispute</th>
                <td className="px-4 py-3 text-text-secondary">
                  We reply within <span className="font-mono tabular-nums">{FEE_TERMS.disputeReplyWorkingDays}</span> working days.{" "}
                  <Link href="/contact" className="font-medium text-grove-brand-text underline underline-offset-4">
                    Contact us
                  </Link>
                  .
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="example-title" className="flex flex-col gap-4">
        <h2 id="example-title" className="text-section text-text">
          Worked example
        </h2>
        <p className="max-w-[65ch] text-body text-text-secondary">
          Say an offer is <span className="font-mono tabular-nums text-text">{formatRupees(FEE_TERMS.exampleAnnualOffer)}</span> a year (
          {formatLpa(FEE_TERMS.exampleAnnualOffer)}). This is an example to show the arithmetic, not a price. The fee is a percentage of
          that amount:
        </p>
        <div className="overflow-x-auto rounded-grove-card border border-border">
          <table className="w-full min-w-[28rem] border-collapse text-left text-small" data-testid="worked-example">
            <caption className="sr-only">Placement fee on an annual offer of {formatRupees(FEE_TERMS.exampleAnnualOffer)}</caption>
            <thead className="bg-surface-subtle text-text">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Percentage</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Fee</th>
                <th scope="col" className="px-4 py-3 font-semibold">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {rows.map((r) => (
                <tr key={r.percent}>
                  <th scope="row" className="px-4 py-3 font-mono font-medium tabular-nums text-text">{r.percent}%</th>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-text">{formatRupees(r.fee)}</td>
                  <td className="px-4 py-3 text-text-secondary">
                    {r.isDefault ? "Default" : r.percent === FEE_TERMS.minPercent ? "Lowest allowed" : "Highest allowed"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="max-w-[65ch] text-small text-text-secondary">You would pay this once, after joining, and only for a role that carries a fee. Tax is shown on the invoice.</p>
      </section>

      <section aria-labelledby="safeguards-title" className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <Scale aria-hidden="true" className="h-5 w-5 text-text-secondary" strokeWidth={1.8} />
          <h2 id="safeguards-title" className="text-section text-text">
            Our safeguards
          </h2>
        </div>
        <ul className="grid max-w-3xl gap-3">
          {SAFEGUARDS.map((s) => (
            <li key={s} className="flex items-start gap-3 text-body text-text">
              <Check aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-state-success" strokeWidth={2.4} />
              <span>{s}</span>
            </li>
          ))}
        </ul>
        <p className="flex items-start gap-2 text-small text-text-secondary">
          <FileText aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Counsel confirms these safeguards for each region before the placement fee is switched on.</span>
        </p>
      </section>
    </div>
  );
}
