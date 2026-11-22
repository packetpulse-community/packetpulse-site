import { Inter, JetBrains_Mono, Noto_Sans_Devanagari } from "next/font/google";

// DEC-004 and Document 2 section 5: Inter for UI and body, JetBrains Mono for technical text and
// numbers (sparingly), Noto Sans Devanagari as the Hindi fallback, then system fonts.
// next/font downloads the files at build time and serves them from our own origin (self-hosted,
// no request to Google from the browser), with display swap so text shows at once.
// next/font needs literal options here (no spreads or shared constants); fonts.test.ts asserts them.
export const inter = Inter({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-inter",
  weight: ["400", "500", "600", "700"],
});

export const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-jetbrains-mono",
  weight: ["400", "500", "600"],
});

export const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari", "latin"],
  display: "swap",
  variable: "--font-devanagari",
  weight: ["400", "600", "700"],
});

/** Class names that define the three font variables; put on <html>. */
export const fontVariableClasses = [inter.variable, jetbrainsMono.variable, notoSansDevanagari.variable].join(" ");
