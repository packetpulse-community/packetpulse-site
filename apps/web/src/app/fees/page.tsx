import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarketingBackground } from "@/features/landing/components/MarketingBackground";
import { Navbar } from "@/features/landing/components/Navbar";
import { PublicFooter } from "@/features/landing/components/PublicFooter";
import { feesPageEnabled } from "@/features/landing/api/public-flags";
import { FeesPage } from "@/features/fees/components/FeesPage";

export const metadata: Metadata = {
  title: "How fees work (draft) | PacketPulse",
  description: "What is free, what may cost money, and when a placement fee applies. Draft.",
};

// The flag can change at any time, so this page is never prerendered or cached.
export const dynamic = "force-dynamic";

// SCR-002 is a DRAFT behind the pages.fees switch (default off). While it is off the route answers "not found", so
// the public site never describes a fee that does not exist yet. A failed flag read counts as off.
export default async function FeesRoute() {
  if (!(await feesPageEnabled())) notFound();
  return (
    <MarketingBackground>
      <Navbar />
      <main id="main" tabIndex={-1} className="outline-none">
        <FeesPage />
      </main>
      <PublicFooter />
    </MarketingBackground>
  );
}
