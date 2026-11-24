"use client";

import Link from "next/link";
import { Send, MessageCircle } from "lucide-react";
import { BrandLogo } from "@/shared/components/BrandLogo";
import { useT } from "@/shared/i18n/I18nProvider";
import type { MessageKey } from "@/shared/i18n/locales";
import { SessionAwareLink } from "@/shared/auth/SessionAwareLink";

// lucide-react dropped brand/logo icons (trademark reasons) — small inline SVGs
// for the two brand marks it no longer ships, rather than pulling in a whole
// separate icon package for two glyphs.
function InstagramIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

function LinkedinIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect x="2" y="9" width="4" height="12" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  );
}

const QUICK_LINK_CLASS = "text-sm text-text-secondary transition-colors hover:text-text";

const QUICK_LINKS: { href: string; label: MessageKey }[] = [
  { href: "/", label: "site.nav.home" },
  { href: "/about", label: "site.nav.about" },
  { href: "/resources", label: "site.nav.resources" },
  { href: "/recordings", label: "site.nav.recordings" },
  { href: "/blogs", label: "site.nav.blogs" },
  { href: "/tools", label: "site.nav.tools" },
  { href: "/contact", label: "site.nav.contact" },
];

// Same real accounts the reference community site (packetpulse.vercel.app) links to.
const SOCIAL_LINKS = [
  { href: "https://www.instagram.com/i.magnet", label: "Instagram", Icon: InstagramIcon },
  { href: "https://chat.whatsapp.com/G44DznPtetSFvKV3HoGTdX", label: "WhatsApp", Icon: MessageCircle },
  { href: "https://t.me/a64Ulse", label: "Telegram", Icon: Send },
  { href: "https://www.linkedin.com/in/sumit-kashyap-443635250", label: "LinkedIn", Icon: LinkedinIcon },
];

// Doc 2 s7: "Footer: Fees, privacy, terms, contact; not repeated inside the app | Trust links without clutter".
// Fees shows only while the `pages.fees` switch is on: the server wrapper (PublicFooter) reads it and fails closed.
export function Footer({ showFees = false }: { showFees?: boolean }) {
  const t = useT();
  return (
    <footer className="border-t border-border bg-surface">
      <div className="container grid gap-10 py-14 md:grid-cols-3">
        <div className="flex flex-col gap-4">
          <Link href="/">
            <BrandLogo />
          </Link>
          <p className="max-w-xs text-sm text-text-secondary">{t("footer.tagline")}</p>
          <div className="flex gap-3">
            {SOCIAL_LINKS.map(({ href, label, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noreferrer"
                aria-label={label}
                className="text-text-secondary transition-colors hover:text-primary-text"
              >
                <Icon className="h-5 w-5" />
              </a>
            ))}
          </div>
        </div>

        <div>
          <h2 className="mb-4 text-sm font-semibold">{t("footer.quickLinks")}</h2>
          <ul className="flex flex-col gap-2">
            {QUICK_LINKS.map((link) => (
              <li key={link.href + link.label}>
                <Link href={link.href} className={QUICK_LINK_CLASS}>
                  {t(link.label)}
                </Link>
              </li>
            ))}
            <SessionAwareLink
              asListItem
              signedOut={{ href: "/login", label: t("common.signIn") }}
              signedIn={{ href: "/dashboard", label: t("common.dashboard") }}
              className={QUICK_LINK_CLASS}
              placeholderClassName="h-5 w-16"
            />
            <SessionAwareLink
              asListItem
              signedOut={{ href: "/register", label: t("common.joinUs") }}
              signedIn={null}
              className={QUICK_LINK_CLASS}
              placeholderClassName="h-5 w-16"
            />
          </ul>
        </div>

        <div>
          <h2 className="mb-4 text-sm font-semibold">{t("footer.contactUs")}</h2>
          <ul className="flex flex-col gap-2 text-sm text-text-secondary">
            <li>
              <a href="mailto:packetpulse25@gmail.com" className="hover:text-text">
                packetpulse25@gmail.com
              </a>
            </li>
            <li>Bangalore, India, 560001</li>
            <li>
              <a href="tel:+918793700336" className="hover:text-text">
                +91 8793700336
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="container flex flex-col items-center gap-3 border-t border-border py-6 text-sm text-text-secondary">
        <nav aria-label={t("footer.legal")}>
          <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            {showFees && (
              <li>
                <Link href="/fees" className={QUICK_LINK_CLASS}>
                  {t("footer.fees")}
                </Link>
              </li>
            )}
            <li>
              <Link href="/privacy" className={QUICK_LINK_CLASS}>
                {t("footer.privacy")}
              </Link>
            </li>
            <li>
              <Link href="/terms" className={QUICK_LINK_CLASS}>
                {t("footer.terms")}
              </Link>
            </li>
          </ul>
        </nav>
        <p>{t("footer.copyright", { year: new Date().getFullYear() })}</p>
      </div>
    </footer>
  );
}
