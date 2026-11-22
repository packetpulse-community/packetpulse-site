// @vitest-environment jsdom
// Chart wrapper (Document 2 section 10, G11): title, unit, text summary, legend, data table alternative,
// and series colours from module accents, never status colours.
import { afterEach, describe, expect, it } from "vitest";
import { act } from "react";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { ChartFrame, SERIES, SERIES_OTHER } from "./index";
import { UserGrowthChart } from "@/features/admin/components/UserGrowthChart";
import { ActivityDistributionChart } from "@/features/admin/components/ActivityDistributionChart";

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
});

const frame = (
  <main>
    <h1>Analytics</h1>
    <ChartFrame title="Signups" unit="Members per day" summary="12 members joined; the busiest day was 3 Nov." table={{ columns: ["Date", "Members"], rows: [["2 Nov", 4], ["3 Nov", 8]] }} legend={<p>Members</p>}>
      <svg data-testid="chart" aria-hidden="true" width="10" height="10" />
    </ChartFrame>
  </main>
);

describe("ChartFrame", () => {
  it("shows title, unit and a text summary, with the chart and legend", async () => {
    mounted = await render(frame);
    const c = mounted.container;
    expect(c.querySelector("figure h2")?.textContent).toBe("Signups");
    expect(c.textContent).toContain("Unit: Members per day");
    expect(c.textContent).toContain("12 members joined; the busiest day was 3 Nov.");
    expect(c.querySelector("[data-testid=chart]")).not.toBeNull();
    expect(c.textContent).toContain("Members");
    expect(c.querySelector("figure")?.getAttribute("aria-describedby")).toBeTruthy();
    await expectNoViolations();
  });

  it("swaps the chart for a data table with the same numbers, and back", async () => {
    mounted = await render(frame);
    const c = mounted.container;
    const toggle = c.querySelector("figure button") as HTMLButtonElement;
    expect(toggle.textContent).toBe("Show data table");
    await act(async () => toggle.click());
    expect(c.querySelector("[data-testid=chart]")).toBeNull();
    expect([...c.querySelectorAll("th")].map((t) => t.textContent)).toEqual(["Date", "Members"]);
    expect([...c.querySelectorAll("tbody td")].map((t) => t.textContent)).toEqual(["2 Nov", "4", "3 Nov", "8"]);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    await expectNoViolations();
    await act(async () => toggle.click());
    expect(c.querySelector("[data-testid=chart]")).not.toBeNull();
  });

  it("uses module accents for series and no status colours", () => {
    const all = JSON.stringify([...SERIES, SERIES_OTHER]);
    expect(all).toContain("module-community");
    expect(all).toContain("module-learning");
    expect(all).toContain("module-payments");
    expect(all).not.toMatch(/success|warning|danger|info/);
  });
});

describe("admin charts use ChartFrame", () => {
  it("UserGrowthChart has a summary, unit and table", async () => {
    mounted = await render(
      <main>
        <h1>Dashboard</h1>
        <UserGrowthChart data={[{ date: "2026-11-01", count: 2 }, { date: "2026-11-02", count: 5 }]} />
      </main>,
    );
    expect(mounted.container.textContent).toContain("7 new registrations over 2 days");
    expect(mounted.container.textContent).toContain("Unit: New registrations per day");
    await expectNoViolations();
  });
  it("ActivityDistributionChart summarises the top action and lists values", async () => {
    mounted = await render(
      <main>
        <h1>Dashboard</h1>
        <ActivityDistributionChart data={[{ action: "user_approved", count: 6 }, { action: "quiz_created", count: 2 }]} />
      </main>,
    );
    expect(mounted.container.textContent).toContain("8 admin actions");
    expect(mounted.container.textContent).toContain("User approvals with 6 (75%)");
    expect(mounted.container.innerHTML).not.toMatch(/stroke-(warning|danger|info)/);
    await expectNoViolations();
  });
});
