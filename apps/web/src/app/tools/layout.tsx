import { MarketingBackground } from "@/features/landing/components/MarketingBackground";
import { Navbar } from "@/features/landing/components/Navbar";
import { PublicFooter } from "@/features/landing/components/PublicFooter";

// Public Tools area: usable without an account, so it also works as a front door to the community.
export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return (
    <MarketingBackground>
      <Navbar />
      <main id="main" tabIndex={-1} data-module="learning" className="container flex-1 py-8 outline-none">
        {children}
      </main>
      <PublicFooter />
    </MarketingBackground>
  );
}
