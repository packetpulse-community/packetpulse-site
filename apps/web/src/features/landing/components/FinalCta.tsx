import { SessionAwareLink } from "@/shared/auth/SessionAwareLink";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { cn } from "@/shared/utils/cn";

// Closing call to action (Home and About). Plain and calm (Doc 2 s3, s11): no urgency, no member counts.
// Signed-in visitors see one link to the dashboard and no Join or Sign in block.
export function FinalCta() {
  return (
    <section aria-labelledby="final-cta-title" className="container py-16">
      <div className="flex flex-col items-start gap-5 rounded-grove-panel border border-border bg-surface p-8 md:p-10">
        <h2 id="final-cta-title" className="text-section text-text">
          Take your first step
        </h2>
        <p className="max-w-[60ch] text-body text-text-secondary">
          Join the community, add your skills and take an assessment. Everything you add is yours to review and change.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <SessionAwareLink
            signedOut={{ href: "/register", label: "Join PacketPulse" }}
            signedIn={{ href: "/dashboard", label: "Go to your dashboard" }}
            className={cn(buttonVariants({ variant: "default", size: "lg" }))}
            placeholderClassName="h-11 w-48"
          />
          <SessionAwareLink
            signedOut={{ href: "/login", label: "Sign in" }}
            signedIn={null}
            className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
            placeholderClassName="h-11 w-24"
          />
        </div>
      </div>
    </section>
  );
}
