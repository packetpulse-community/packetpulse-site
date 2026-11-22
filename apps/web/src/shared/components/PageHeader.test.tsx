// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { Bell } from "lucide-react";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { PageHeader } from "./PageHeader";

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
});

describe("PageHeader (Doc 2 section 7, G3)", () => {
  it("renders an icon tile, one H1, a description and one action", async () => {
    mounted = await render(
      <main>
        <PageHeader icon={Bell} title="Notifications" description="What happened." action={<button>Mark all read</button>} />
      </main>,
    );
    const c = mounted.container;
    expect(c.querySelectorAll("h1")).toHaveLength(1);
    expect(c.querySelector("h1")?.textContent).toBe("Notifications");
    const tile = c.querySelector(".module-tile");
    expect(tile?.getAttribute("aria-hidden")).toBe("true");
    expect(tile?.querySelector("svg")).not.toBeNull();
    expect(c.querySelector("header p")?.textContent).toBe("What happened.");
    expect(c.querySelectorAll("header button")).toHaveLength(1);
    await expectNoViolations();
  });

  it("uses the page heading type (30 to 48 px, bold) and omits the optional parts", async () => {
    mounted = await render(<PageHeader icon={Bell} title="Users" />);
    expect(mounted.container.querySelector("h1")?.className).toContain("text-page");
    expect(mounted.container.querySelector("header p")).toBeNull();
    expect(mounted.container.querySelectorAll("button")).toHaveLength(0);
  });
});
