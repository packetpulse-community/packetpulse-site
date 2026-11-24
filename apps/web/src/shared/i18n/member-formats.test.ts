import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Document 2 section 11.3 (formats) and the owner's i18n decision: every date, rupee amount and count the member
// modules show goes through shared/i18n/format.ts (useFormatters on the client, formatDate and friends on the server),
// so they follow the chosen language and the Indian grouping. Direct toLocale*String and Intl.*Format calls are not allowed there.
const ROOT = join(__dirname, "../..");
const FOLDERS = [
  "features/forums", "features/notifications", "features/profile", "features/onboarding", "features/skills", "features/privacy",
  "features/resources", "features/recordings", "features/blogs", "app/(protected)/forums", "app/(protected)/notifications",
  "app/(protected)/profile", "app/(protected)/certificates", "app/(protected)/resources", "app/(protected)/recordings",
  "app/(protected)/settings/notifications", "app/(protected)/settings/privacy", "app/(onboarding)", "app/blogs",
];
const FORBIDDEN = /\.toLocale(Date|Time)?String\(|new Intl\.(DateTimeFormat|NumberFormat)\(|\.toFixed\(\s*\d\s*\)\s*\}?\s*%?/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [p] : [];
  });
}

describe("member modules format through the shared formatters", () => {
  it("has no direct locale formatting", () => {
    const hits = FOLDERS.flatMap((f) => files(join(ROOT, f)))
      .flatMap((file) => readFileSync(file, "utf8").split("\n").map((line, i) => ({ file, line, n: i + 1 })))
      .filter(({ line }) => !line.trim().startsWith("//") && FORBIDDEN.test(line))
      .map(({ file, n, line }) => `${file.replace(ROOT, "src")}:${n}: ${line.trim()}`);
    expect(hits).toEqual([]);
  });
});
