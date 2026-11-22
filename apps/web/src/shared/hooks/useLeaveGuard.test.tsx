// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { render, type Rendered } from "@/test/axe";
import { useLeaveGuard } from "./useLeaveGuard";

function Probe({ dirty, skipFirst }: { dirty: boolean; skipFirst?: boolean }) {
  const { skipNextGuard } = useLeaveGuard(dirty, "Leave without saving?");
  if (skipFirst) skipNextGuard();
  return <a href="/elsewhere">Elsewhere</a>;
}

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  vi.restoreAllMocks();
});

const clickLink = async (a: Element) => {
  const ev = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
  await act(async () => {
    a.dispatchEvent(ev);
  });
  return ev;
};

describe("useLeaveGuard (DES-012)", () => {
  it("asks before an in-app link leaves while there are unsaved changes, and cancels on No", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    mounted = await render(<Probe dirty />);
    const ev = await clickLink(mounted.container.querySelector("a")!);
    expect(confirm).toHaveBeenCalledWith("Leave without saving?");
    expect(ev.defaultPrevented).toBe(true);
  });

  it("lets the click through when the person confirms", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    mounted = await render(<Probe dirty />);
    const ev = await clickLink(mounted.container.querySelector("a")!);
    // jsdom does not navigate; the click is not cancelled by the guard.
    expect(ev.defaultPrevented).toBe(false);
  });

  it("does nothing when nothing is unsaved", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    mounted = await render(<Probe dirty={false} />);
    await clickLink(mounted.container.querySelector("a")!);
    expect(confirm).not.toHaveBeenCalled();
    const before = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(before);
    expect(before.defaultPrevented).toBe(false);
  });

  it("shows the browser prompt on tab close or reload while unsaved", async () => {
    mounted = await render(<Probe dirty />);
    const before = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(before);
    expect(before.defaultPrevented).toBe(true);
  });

  it("skipNextGuard lets a navigation after a successful save through", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    mounted = await render(<Probe dirty skipFirst />);
    await clickLink(mounted.container.querySelector("a")!);
    expect(confirm).not.toHaveBeenCalled();
  });
});
