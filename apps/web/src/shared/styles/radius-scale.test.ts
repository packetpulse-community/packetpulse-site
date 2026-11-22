import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

// Document 2 section 6 (G9): "Radius 6 tags, 10 buttons and inputs, 14 cards and dialogs, 20 feature
// panels, pill for chips". Generic Tailwind radii (rounded, rounded-sm/md/lg/xl/2xl/3xl) are not allowed;
// use rounded-grove-tag, -control, -card, -panel or -pill (or rounded-full for circles).
//
// These folders are rebuilt later by other work and are not checked yet. Remove an entry from the list
// when its folder is rebuilt.
const NOT_CHECKED_YET = [
  "features/onboarding/",
  "features/profile/",
  "features/auth/",
  "features/landing/",
  "features/dashboard/",
  "app/(protected)/dashboard/",
  "app/page.tsx",
];

const SRC = join(__dirname, "..", "..");
const GENERIC = /(?<![\w-])rounded(?:-(?:[trblxyse]{1,2}))?(?:-(?:sm|md|lg|xl|2xl|3xl))?(?![\w-])/g;

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx|ts)$/.test(name) && !/\.test\.(tsx|ts)$/.test(name)) out.push(p);
  }
  return out;
}

describe("radius scale (Doc 2 section 6)", () => {
  it("uses only the Grove radius tokens outside the folders still to be rebuilt", () => {
    const offenders: string[] = [];
    for (const file of walk(SRC)) {
      const rel = relative(SRC, file).split(sep).join("/");
      if (NOT_CHECKED_YET.some((x) => rel.startsWith(x))) continue;
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
          // Only class strings: look inside quotes and template literals.
          for (const m of line.matchAll(/(["'`])((?:(?!\1).)*)\1/g)) {
            const hit = m[2]?.match(GENERIC);
            if (hit && /\brounded/.test(m[2] ?? "") && !/^[A-Z]/.test(m[2] ?? "")) {
              const generic = hit.filter((h) => h !== "rounded-full" && h !== "rounded-none");
              if (generic.length) offenders.push(`${rel}:${i + 1} ${generic.join(", ")}`);
            }
          }
        });
    }
    expect(offenders).toEqual([]);
  });

  it("defines the token radii at 6, 10, 14, 20 px and a pill", () => {
    const css = readFileSync(join(SRC, "shared/styles/grove-tokens.css"), "utf8");
    expect(css).toMatch(/--grove-radius-tag:\s*6px/);
    expect(css).toMatch(/--grove-radius-control:\s*10px/);
    expect(css).toMatch(/--grove-radius-card:\s*14px/);
    expect(css).toMatch(/--grove-radius-panel:\s*20px/);
    expect(css).toMatch(/--grove-radius-pill:\s*9999px/);
  });
});
