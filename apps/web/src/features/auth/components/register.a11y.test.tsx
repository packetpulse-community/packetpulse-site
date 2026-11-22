// @vitest-environment jsdom
// Axe scan and rule checks for the Join form (SCR-003, PRD-002, PRD-004, OPEN-20, TEST-001, TEST-A11Y).
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { RegisterForm } from "./RegisterForm";

vi.mock("next/navigation", () => ({ usePathname: () => "/register", useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock("next/link", () => ({
  default: ({ href, children, prefetch: _p, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/features/privacy/api/privacy.api", () => ({ privacyKeys: { policies: ["policies"] }, privacyApi: { policies: async () => [] } }));

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
});

const setValue = (id: string, value: string) => {
  const el = mounted!.container.querySelector<HTMLInputElement>(`#${id}`)!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
};

describe("the Join form", () => {
  it("asks for Fresher or Experienced and a date of birth instead of the 1.x level, with no axe violations", async () => {
    mounted = await render(
      <QueryClientProvider client={new QueryClient()}>
        <main data-theme="grove">
          <RegisterForm />
        </main>
      </QueryClientProvider>,
    );
    const radios = [...mounted.container.querySelectorAll<HTMLInputElement>("input[type=radio][name=candidateType]")].map((r) => r.value);
    expect(radios).toEqual(["fresher", "experienced"]);
    expect(mounted.container.querySelector("#professionalExperience")).toBeNull();
    expect(mounted.container.querySelector("#dateOfBirth")).not.toBeNull();
    await expectNoViolations();
  });

  it("an under-18 date of birth is refused inline, says no account was created, and sends nothing", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    mounted = await render(
      <QueryClientProvider client={new QueryClient()}>
        <main data-theme="grove">
          <RegisterForm />
        </main>
      </QueryClientProvider>,
    );
    const young = new Date();
    young.setUTCFullYear(young.getUTCFullYear() - 16);
    await act(async () => {
      setValue("dateOfBirth", young.toISOString().slice(0, 10));
    });
    await act(async () => {
      mounted!.container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mounted.container.querySelector("#dateOfBirth-error")?.textContent).toBe("PacketPulse is for members aged 18 or older. We have not created an account.");
    expect(mounted.container.querySelector("#candidateType-error")?.textContent).toContain("Choose Fresher or Experienced");
    expect(fetchSpy.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toHaveLength(0);
    await expectNoViolations();
    fetchSpy.mockRestore();
  });
});
