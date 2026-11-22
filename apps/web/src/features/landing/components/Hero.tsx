import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SessionAwareLink } from "@/shared/auth/SessionAwareLink";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { cn } from "@/shared/utils/cn";
import { LOOP_STAGES } from "@/features/dashboard/lib/loop-stages";

// SCR-001 hero. Built from type and the Grove tokens only (owner decision 22 Nov 2026: no illustrations, nothing
// copied from the reference files). The panel is the deep-teal hero background (Doc 2 s4.1: #001D21 to #002631);
// the `dark` class re-points the tokens inside it, so text is #F5F8F6 and the one action is lime with #001D21
// text (Doc 2 s4.1). The gradient runs between the two deep teals only, so text never sits on the pale end
// (Doc 2 s4.4: "Hero gradients keep text off the pale eucalyptus end (it measured 2.1:1)").
// Voice (Doc 2 s3): plain, direct, encouraging; no urgency, no scarcity, no unverified numbers.
export function Hero({ showFees }: { showFees: boolean }) {
  return (
    <section
      aria-labelledby="home-title"
      className="dark bg-[linear-gradient(135deg,var(--grove-teal)_0%,var(--grove-teal-raised)_100%)] text-text"
    >
      <div className="container flex flex-col gap-8 py-16 md:py-24">
        <div className="flex max-w-3xl flex-col gap-5">
          <p className="text-small font-medium text-text-secondary">PacketPulse community and career platform</p>
          <h1 id="home-title" className="text-page text-text">
            Connect, Learn &amp; Grow Together
          </h1>
          <p className="max-w-[60ch] text-body text-text-secondary md:text-lg">
            PacketPulse helps network, security and cloud engineers learn, prove what they can do, and be trusted for it.
            You build a profile that shows evidence, not just claims.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <SessionAwareLink
            signedOut={{ href: "/register", label: "Join PacketPulse" }}
            signedIn={{ href: "/dashboard", label: "Go to your dashboard" }}
            trailingIcon={<ArrowRight aria-hidden="true" className="h-4 w-4" />}
            className={cn(buttonVariants({ variant: "lime", size: "lg" }))}
            placeholderClassName="h-11 w-48"
          />
          <SessionAwareLink
            signedOut={{ href: "/login", label: "Sign in" }}
            signedIn={null}
            className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
            placeholderClassName="h-11 w-24"
          />
          {showFees && (
            <Link href="/fees" className="inline-flex min-h-10 items-center px-2 text-small font-medium text-text underline underline-offset-4 hover:text-accent">
              How fees work
            </Link>
          )}
        </div>

        <ol aria-label="The PacketPulse loop, in order" className="flex flex-wrap items-center gap-x-2 gap-y-2 text-small text-text-secondary">
          {LOOP_STAGES.map((stage, i) => (
            <li key={stage.id} className="flex items-center gap-2">
              <span className="rounded-grove-pill border border-border px-3 py-1 font-medium text-text">{stage.label}</span>
              {i < LOOP_STAGES.length - 1 && <span aria-hidden="true">&rarr;</span>}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
