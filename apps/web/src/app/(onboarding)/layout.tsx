import Link from "next/link";
import { BrandLogo } from "@/shared/components/BrandLogo";
import { LanguageSwitch } from "@/shared/i18n";

// A quiet shell for the onboarding flow: no member navigation until the required details are in. The wordmark
// replaces the image logo (OPEN-02), and the language switch stays available so the flow can be read in Hindi.
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" tabIndex={-1} className="relative flex min-h-screen flex-col items-center bg-background px-4 py-8 text-text outline-none sm:py-12">
      <div className="w-full max-w-3xl">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex min-h-10 items-center rounded-grove-control focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus">
            <BrandLogo />
          </Link>
          <LanguageSwitch />
        </div>
        <div className="rounded-grove-card border border-border bg-surface p-4 sm:p-8">{children}</div>
      </div>
    </main>
  );
}
