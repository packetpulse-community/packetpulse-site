// @vitest-environment jsdom
// SCR-002 Fees (PRD-037, PRD-038, Doc 1 s10.5): the draft page states the document's values, invents no prices and says it is a draft.
import { afterEach, describe, expect, it } from "vitest";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { FeesPage } from "./FeesPage";

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
});
const show = async () => {
  mounted = await render(
    <div data-theme="grove">
      <main>
        <FeesPage />
      </main>
    </div>,
  );
  return mounted.container;
};

describe("Fees page (SCR-002)", () => {
  it("is marked as a draft and awaiting owner review", async () => {
    const c = await show();
    expect(c.querySelector("h1")?.textContent).toBe("How fees work");
    expect(c.querySelector('[data-testid="fees-draft-marker"]')?.textContent).toContain("Applied best suggestion, awaiting owner review");
    expect(c.textContent).toContain("Draft");
    await expectNoViolations();
  });

  it("states PRD-038 and Doc 1 s10.5 values", async () => {
    const t = (await show()).textContent ?? "";
    expect(t).toMatch(/Default\s*1%/);
    expect(t).toContain("0.1%");
    expect(t).toContain("5%");
    expect(t).toContain("due in 15 days");
    expect(t).toContain("you owe nothing");
    expect(t).toContain("within 30 days of");
    expect(t).toContain("50%");
    expect(t).toContain("within 90 days");
    expect(t).toContain("5 working days");
    expect(t).toContain("GST invoice");
    expect(t).toContain("never for screening or forwarding");
    expect(t).toContain("never changes screening, ranking or forwarding");
    expect(t).toContain("employer");
    expect(t).toContain("marked clearly");
    expect(t).toContain("Counsel confirms");
    expect(t).toContain("tick a declaration and give explicit permission");
    expect(t).toContain("second time");
  });

  it("shows a worked example with the document's money format, and invents no price", async () => {
    const c = await show();
    const rows = [...c.querySelectorAll('[data-testid="worked-example"] tbody tr')].map((r) => r.textContent);
    expect(rows).toEqual(["0.1%₹1,250Lowest allowed", "1%₹12,500Default", "5%₹62,500Highest allowed"]);
    expect(c.textContent).toContain("₹12,50,000");
    expect(c.textContent).toContain("12.5 LPA");
    expect(c.textContent).toContain("not a price");
    expect(c.textContent).toContain("Not set yet");
    // The only rupee amounts are the example offer and the three example fees.
    const amounts = (c.textContent ?? "").match(/₹[\d,]+/g) ?? [];
    expect(new Set(amounts)).toEqual(new Set(["₹12,50,000", "₹1,250", "₹12,500", "₹62,500"]));
  });

  it("uses the product vocabulary: Placement fee, never commission", async () => {
    const t = (await show()).textContent ?? "";
    expect(t).toContain("Placement fee");
    expect(t).not.toMatch(/commission/i);
    expect(t).not.toMatch(/limited time|hurry|act now/i);
  });

  it("every table becomes stacked cards below 768 px with the key fact first (Doc 2 s7), one version visible at a time", async () => {
    const c = await show();
    expect(c.querySelectorAll("table")).toHaveLength(3);
    for (const table of c.querySelectorAll("table")) expect(table.parentElement?.className).toMatch(/hidden[^"]*md:block/);
    const stacks = c.querySelectorAll("ul.md\\:hidden");
    expect(stacks).toHaveLength(3);
    // the key fact (first cell) leads each card, then labelled values
    const first = stacks[0]!.querySelector("li")!;
    expect(first.querySelector("p")?.textContent).toBe("Priced learning content");
    expect(first.querySelector("dt")?.textContent).toBe("Who pays");
  });
});
