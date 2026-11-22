import type { Metadata } from "next";
import { QueryProvider } from "@/shared/providers/QueryProvider";
import { TooltipProvider } from "@/shared/ui/primitives/Tooltip";
import { GlobalErrorLogger } from "@/shared/components/GlobalErrorLogger";
import { MotionProvider } from "@/shared/components/MotionProvider";
import { SkipLink } from "@/shared/components/SkipLink";
import { I18nProvider } from "@/shared/i18n/I18nProvider";
import { getLocaleAndMessages } from "@/shared/i18n/server";
import { LOCALES } from "@/shared/i18n/locales";
import { THEME_INIT_SCRIPT } from "@/shared/theme/theme";
import { LegacyScope } from "@/shared/theme/LegacyScope";
import { fontVariableClasses } from "@/shared/styles/fonts";
import "@/shared/styles/globals.css";
import "@/shared/styles/motion.css";

export const metadata: Metadata = {
  title: "PacketPulse",
  description: "Community platform for networking professionals",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The language comes from the pp-locale cookie (PRD-048), so the HTML is already in the chosen language on the
  // first paint. Reading a cookie makes pages render per request instead of being prerendered; the cost is noted in
  // docs/ops/i18n.md. <html lang dir> and data-script (Devanagari line height) follow the registry.
  const { locale, messages } = await getLocaleAndMessages();
  const def = LOCALES[locale];
  return (
    // Light is the default. The inline script applies the saved Light/Dark/System choice to <html>
    // before first paint (no flash), so the class it sets is not React's to reconcile.
    <html lang={def.code} dir={def.dir} data-script={def.script} className={fontVariableClasses} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <I18nProvider locale={locale} messages={messages}>
        <SkipLink />
        <QueryProvider>
          <GlobalErrorLogger />
          <MotionProvider>
            <TooltipProvider>
                {/* Legacy page-scope screens render dark until their route group is migrated. */}
                <LegacyScope kind="page">{children}</LegacyScope>
              </TooltipProvider>
          </MotionProvider>
        </QueryProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
