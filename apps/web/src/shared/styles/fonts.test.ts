import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import tailwindConfig from "../../../tailwind.config";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("font loading (DEC-004, Doc 2 section 5, G1)", () => {
  it("self-hosts all three families with display swap and the right subsets and variables", () => {
    const src = read("./fonts.ts");
    expect(src.match(/display: "swap"/g)).toHaveLength(3);
    expect(src).toContain('variable: "--font-inter"');
    expect(src).toContain('variable: "--font-jetbrains-mono"');
    expect(src).toContain('variable: "--font-devanagari"');
    expect(src).toMatch(/subsets: \["devanagari"/);
    expect(src).toMatch(/Inter\(\{\s*subsets: \["latin"/);
  });

  it("loads Inter, JetBrains Mono and Noto Sans Devanagari through next/font", () => {
    const src = read("./fonts.ts");
    expect(src).toContain('from "next/font/google"');
    expect(src).toMatch(/Inter\(/);
    expect(src).toMatch(/JetBrains_Mono\(/);
    expect(src).toMatch(/Noto_Sans_Devanagari\(/);
  });

  it("applies the font variable classes on <html> and no longer overrides --font-inter with a system stack", () => {
    expect(read("../../app/layout.tsx")).toContain("fontVariableClasses");
    expect(read("./globals.css")).not.toMatch(/--font-inter\s*:/);
  });

  it("maps Tailwind font-sans to Inter then Devanagari then system fonts, and font-mono to JetBrains Mono", () => {
    const ff = (tailwindConfig.theme?.extend as { fontFamily: Record<string, string[] | undefined> }).fontFamily;
    expect(ff.sans!.slice(0, 2)).toEqual(["var(--font-inter)", "var(--font-devanagari)"]);
    expect(ff.sans!).toContain("system-ui");
    expect(ff.mono![0]).toBe("var(--font-jetbrains-mono)");
  });

  it("defines the Document 2 type scale", () => {
    const fs = (tailwindConfig.theme?.extend as { fontSize: Record<string, [string, { lineHeight: string }]> }).fontSize;
    expect(fs.body).toEqual(["1rem", expect.objectContaining({ lineHeight: "1.5rem" })]);
    expect(fs.small![1].lineHeight).toBe("1.25rem");
    expect(fs.section).toEqual(["1.5rem", expect.objectContaining({ lineHeight: "2rem", fontWeight: "600" })]);
    expect(fs["card-title"]).toEqual(["1.0625rem", expect.objectContaining({ lineHeight: "1.5rem", fontWeight: "600" })]);
    expect(fs.metric).toEqual(["1.875rem", expect.objectContaining({ lineHeight: "2.25rem", fontWeight: "600" })]);
    expect(fs.page![0]).toMatch(/^clamp\(1\.875rem,.*3rem\)$/);
  });
});
