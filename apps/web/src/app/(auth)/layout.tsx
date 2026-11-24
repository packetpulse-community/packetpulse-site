import Link from "next/link";
import Image from "next/image";
import { SessionAwareBanner } from "@/shared/auth/SessionAwareBanner";
import { getT } from "@/shared/i18n/server";

// The frame of every auth screen (Document 2 section 7): a centred column on the page background, the logo,
// the signed-in banner when the browser looks signed in, then the screen itself (page header and form sections,
// which are the cards). Wide enough for the Join form, one column on phones.
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  return (
    <main id="main" tabIndex={-1} className="relative flex min-h-screen flex-col items-center bg-background px-4 py-16 text-text outline-none sm:px-6">
      <Link href="/" className="absolute right-4 top-4 rounded-grove-control px-2 py-2 text-small text-text-secondary transition-colors hover:text-text sm:right-6 sm:top-6">
        {t("auth.layout.backHome")}
      </Link>

      <div className="w-full max-w-xl">
        <Link href="/" className="mx-auto mb-8 flex w-fit items-center justify-center">
          <Image src="/logo.png" alt={t("brand.name")} width={140} height={54} className="h-14 w-auto" priority />
        </Link>

        <SessionAwareBanner />
        {children}
      </div>
    </main>
  );
}
