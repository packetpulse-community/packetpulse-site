// @vitest-environment jsdom
// Doc 2 s7: "Footer: Fees, privacy, terms, contact; not repeated inside the app | Trust links without clutter".
// Fees shows only while pages.fees is on and fails closed when the switch cannot be read; no axe violations.
import { afterEach, describe, expect, it, vi } from "vitest";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { Footer } from "./Footer";
import { PublicFooter } from "./PublicFooter";

vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ push: vi.fn() }) }));

const apiFetch = vi.fn();
vi.mock("@/shared/api/http-client", () => ({ apiFetch: (...a: unknown[]) => apiFetch(...a) }));

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  apiFetch.mockReset();
});

const legalLinks = (c: HTMLElement) => [...c.querySelectorAll('nav[aria-label="Legal"] a')].map((a) => [a.getAttribute("href"), a.textContent]);

describe("public footer trust links", () => {
  it("links Privacy and Terms always and Fees only when the switch is on", async () => {
    mounted = await render(<div data-theme="grove"><Footer showFees={false} /></div>);
    expect(legalLinks(mounted.container)).toEqual([["/privacy", "Privacy"], ["/terms", "Terms"]]);
    expect(mounted.container.querySelector('a[href="/contact"]')).not.toBeNull();
    await expectNoViolations(mounted.container);
    mounted.unmount();
    mounted = await render(<div data-theme="grove"><Footer showFees /></div>);
    expect(legalLinks(mounted.container)).toEqual([["/fees", "Fees"], ["/privacy", "Privacy"], ["/terms", "Terms"]]);
    await expectNoViolations(mounted.container);
  });

  it("the server wrapper follows pages.fees and hides Fees when the read fails", async () => {
    const element = async () => (await PublicFooter()).props.showFees;
    apiFetch.mockResolvedValueOnce({ flags: { "pages.fees": true } });
    expect(await element()).toBe(true);
    apiFetch.mockResolvedValueOnce({ flags: { "pages.fees": false } });
    expect(await element()).toBe(false);
    apiFetch.mockRejectedValueOnce(new Error("offline"));
    expect(await element()).toBe(false);
  });
});
