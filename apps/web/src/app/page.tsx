import { cookies } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { apiFetch } from "@/shared/api/http-client";
import { resourcesServerApi, type ResourceSummary } from "@/features/resources/api/resources.api";
import { MarketingBackground } from "@/features/landing/components/MarketingBackground";
import { Navbar } from "@/features/landing/components/Navbar";
import { Hero } from "@/features/landing/components/Hero";
import { LoopExplainer } from "@/features/landing/components/LoopExplainer";
import { LatestResources } from "@/features/landing/components/LatestResources";
import { Faq } from "@/features/landing/components/Faq";
import { FinalCta } from "@/features/landing/components/FinalCta";
import { PublicFooter } from "@/features/landing/components/PublicFooter";
import { feesPageEnabled } from "@/features/landing/api/public-flags";

export const metadata = {
  title: "PacketPulse: Connect, Learn & Grow Together",
  description: "A community and career platform for network, security and cloud engineers: learn, practise, prove what you can do and be trusted for it.",
};

async function getLatestResources(cookieHeader: string): Promise<ResourceSummary[]> {
  try {
    const { data } = await resourcesServerApi.list(cookieHeader, "?limit=3");
    return data;
  } catch (err) {
    // Let a maintenance redirect through; otherwise the public marketing page
    // shouldn't hard-fail if the backend is briefly unreachable.
    unstable_rethrow(err);
    return [];
  }
}

// The landing page makes no other members-only call that would surface
// maintenance, so it asks explicitly. Admins (canBypass) still see the site.
async function inMaintenance(cookieHeader: string): Promise<boolean> {
  try {
    const status = await apiFetch<{ maintenanceMode: boolean; canBypass: boolean }>("/site-status", { cookieHeader });
    return status.maintenanceMode && !status.canBypass;
  } catch {
    return false;
  }
}

export default async function LandingPage() {
  const cookieHeader = (await cookies()).toString();
  const [maintenance, latestResources, showFees] = await Promise.all([
    inMaintenance(cookieHeader),
    getLatestResources(cookieHeader),
    feesPageEnabled(),
  ]);
  if (maintenance) redirect("/maintenance");

  return (
    <MarketingBackground>
      <Navbar />
      <main id="main" tabIndex={-1} className="outline-none">
        <Hero showFees={showFees} />
        <LoopExplainer />
        <LatestResources resources={latestResources} />
        <Faq showFees={showFees} />
        <FinalCta />
      </main>
      <PublicFooter />
    </MarketingBackground>
  );
}
