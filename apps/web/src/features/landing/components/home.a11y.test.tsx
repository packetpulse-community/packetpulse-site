// @vitest-environment jsdom
// SCR-001 Home (DEC-001, Doc 2 s3, s4.4, s11): the loop is explained, Join and Sign in show for visitors only, the
// unverified claim and the old hero are gone, and the Fees link follows the pages.fees switch.
import { afterEach, describe, expect, it, vi } from "vitest";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { Hero } from "./Hero";
import { LoopExplainer } from "./LoopExplainer";
import { Faq } from "./Faq";
import { FinalCta } from "./FinalCta";
import { isFlagOn } from "../api/public-flags";
import { LOOP_STAGES } from "@/features/dashboard/lib/loop-stages";

vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ push: vi.fn() }) }));

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  document.cookie = "session_active=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
});
const page = async (showFees: boolean, signedIn: boolean) => {
  if (signedIn) document.cookie = "session_active=true";
  mounted = await render(
    <div data-theme="grove">
      <main>
        <Hero showFees={showFees} />
        <LoopExplainer />
        <Faq showFees={showFees} />
        <FinalCta />
      </main>
    </div>,
  );
  return mounted.container;
};

describe("Home (SCR-001)", () => {
  it("states the tagline as the one H1 and explains all seven stages of the loop in order", async () => {
    const c = await page(false, false);
    expect(c.querySelectorAll("h1")).toHaveLength(1);
    expect(c.querySelector("h1")?.textContent).toBe("Connect, Learn & Grow Together");
    const stages = [...c.querySelectorAll("#loop-title ~ ol h3, section[aria-labelledby=loop-title] ol h3")].map((h) => h.textContent?.replace(/^\d+\.\s*/, ""));
    expect(stages).toEqual(LOOP_STAGES.map((s) => s.label));
    expect(stages).toEqual(["Learn", "Practice", "Prove", "Verify", "Connect", "Get hired", "Grow"]);
    await expectNoViolations();
  });

  it("removes the unverified claim and the old counts; says plainly what is not available yet", async () => {
    const c = await page(false, false);
    const text = c.textContent ?? "";
    expect(text).not.toMatch(/2000|thousands|hundreds of|over \d+/i);
    expect(text).not.toMatch(/Our Growth in Numbers|What Our Members Say|Upcoming Events/);
    expect(c.querySelectorAll("img")).toHaveLength(0);
    expect(c.querySelector('[data-module="recruitment"]')?.textContent).toContain("Not available yet");
  });

  it("voice: no urgency or scarcity words (Doc 2 s3, s11)", async () => {
    const c = await page(true, false);
    expect(c.textContent).not.toMatch(/limited time|hurry|don't miss|last chance|only \d+ left|act now|today only/i);
  });

  it("a visitor sees Join and Sign in; one lime primary action in the hero", async () => {
    const c = await page(false, false);
    const hero = c.querySelector("section[aria-labelledby=home-title]")!;
    expect([...hero.querySelectorAll("a")].map((a) => a.textContent)).toEqual(expect.arrayContaining(["Join PacketPulse", "Sign in"]));
    expect(hero.querySelectorAll("a.bg-accent")).toHaveLength(1);
    expect(hero.className).toContain("dark");
  });

  it("a signed-in visitor sees no Join or Sign in", async () => {
    const c = await page(true, true);
    const labels = [...c.querySelectorAll("a")].map((a) => a.textContent);
    expect(labels).toContain("Go to your dashboard");
    expect(labels).not.toContain("Join PacketPulse");
    expect(labels).not.toContain("Sign in");
  });

  it("'How fees work' appears only when pages.fees is on", async () => {
    let c = await page(false, false);
    expect(c.querySelector('a[href="/fees"]')).toBeNull();
    expect(c.textContent).not.toContain("Is there a fee?");
    mounted?.unmount();
    c = await page(true, false);
    expect(c.querySelector('a[href="/fees"]')?.textContent).toBe("How fees work");
    expect(c.textContent).toContain("Is there a fee?");
    await expectNoViolations();
  });
});

describe("the fees switch is read fail-closed", () => {
  it("is on only when the flag is exactly true; missing, false or a failed read mean off", () => {
    expect(isFlagOn({ flags: { "pages.fees": true } }, "pages.fees")).toBe(true);
    expect(isFlagOn({ flags: { "pages.fees": false } }, "pages.fees")).toBe(false);
    expect(isFlagOn({ flags: {} }, "pages.fees")).toBe(false);
    expect(isFlagOn(null, "pages.fees")).toBe(false);
  });
});
