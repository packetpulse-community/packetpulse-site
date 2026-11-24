// @vitest-environment jsdom
// OPEN-13 password policy on the screens, DES-012 / Document 2 section 10 forms, section 11.1 errors, PRD-049:
// the sign-in, register, reset-password, verify-email and change-password screens in English and Hindi, in the
// grove theme, with no axe violations; the live helper states the 12-character rule in text and a glyph.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { I18nProvider } from "@/shared/i18n/I18nProvider";
import { LOCALES } from "@/shared/i18n/locales";
import { PasswordField } from "@/shared/components/PasswordField";
import { PasswordMatch, PasswordRequirements } from "@/shared/components/PasswordRequirements";
import { LoginForm } from "./LoginForm";
import { RegisterForm } from "./RegisterForm";
import { ForgotPasswordFlow } from "./ForgotPasswordFlow";
import { VerifyEmailCodeForm } from "./VerifyEmailCodeForm";
import { ChangePasswordForm } from "@/features/profile/components/ChangePasswordForm";

vi.mock("next/navigation", () => ({ usePathname: () => "/login", useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock("next/link", () => ({
  default: ({ href, children, prefetch: _p, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/features/privacy/api/privacy.api", () => ({ privacyKeys: { policies: ["policies"] }, privacyApi: { policies: async () => [] } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
});

async function show(node: React.ReactNode, locale: "en" | "hi" = "en") {
  const messages = await LOCALES[locale].load();
  mounted = await render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nProvider locale={locale} messages={messages}>
        <main data-theme="grove">{node}</main>
      </I18nProvider>
    </QueryClientProvider>,
  );
  return mounted;
}
const setValue = (id: string, value: string) => {
  const el = mounted!.container.querySelector<HTMLInputElement>(`#${id}`)!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
};
const text = (selector: string) => mounted!.container.querySelector(selector)?.textContent ?? "";

describe("live password helper (OPEN-13)", () => {
  it("says how many of 12 characters in text and a glyph, and announces only when the state changes", async () => {
    const view = await show(<PasswordRequirements id="h" password="abc" />);
    expect(view.container.textContent).toContain("3 of 12 characters");
    expect(view.container.querySelector("svg")).not.toBeNull(); // glyph, not colour alone
    const status = view.container.querySelector("[role=status]")!;
    expect(status.textContent).toBe("Not long enough yet. Use at least 12 characters.");
    // More typing in the same state leaves the announced text unchanged (not read out on every key).
    await act(async () => view.root.render(<QueryClientProvider client={new QueryClient()}><PasswordRequirements id="h" password="abcdefg" /></QueryClientProvider>));
    expect(view.container.querySelector("[role=status]")!.textContent).toBe("Not long enough yet. Use at least 12 characters.");
    await act(async () => view.root.render(<QueryClientProvider client={new QueryClient()}><PasswordRequirements id="h" password="abcdefghijkl" /></QueryClientProvider>));
    expect(view.container.textContent).toContain("12 characters. Long enough.");
    expect(view.container.querySelector("[role=status]")!.textContent).toBe("Long enough.");
    await act(async () => view.root.render(<QueryClientProvider client={new QueryClient()}><PasswordRequirements id="h" password={"a".repeat(73)} /></QueryClientProvider>));
    expect(view.container.textContent).toContain("at most 72 bytes");
  });

  it("asks for no capitals, numbers or symbols", async () => {
    const view = await show(<PasswordRequirements id="h" password="alllowercase" />);
    expect(view.container.textContent).not.toMatch(/uppercase|special|symbol required/i);
    expect(view.container.textContent).toContain("12 characters. Long enough.");
  });

  it("the match line is text plus a glyph", async () => {
    const view = await show(<PasswordMatch id="m" password="abcdefghijkl" confirm="abcdefghijkl" />);
    expect(view.container.textContent).toContain("Passwords match");
    expect(view.container.querySelector("svg")).not.toBeNull();
  });
});

describe("PasswordField", () => {
  it("has a label, a hint, a show/hide control, links its error, allows paste and password managers", async () => {
    const view = await show(<PasswordField id="pw" autoComplete="new-password" label="Password" hint="Hint text" newPassword value="abc" error="Too short" />);
    const input = view.container.querySelector<HTMLInputElement>("#pw")!;
    expect(view.container.querySelector("label[for=pw]")?.textContent).toBe("Password");
    expect(input.type).toBe("password");
    expect(input.autocomplete).toBe("new-password");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe("pw-hint pw-helper pw-error");
    expect(view.container.querySelector("#pw-error")?.getAttribute("role")).toBe("alert");
    // Paste is not blocked: no paste/copy/drop handlers and no autocomplete="off".
    expect(input.getAttribute("onpaste")).toBeNull();
    expect(input.autocomplete).not.toBe("off");
    const toggle = view.container.querySelector<HTMLButtonElement>("button[aria-pressed]")!;
    expect(toggle.getAttribute("aria-label")).toBe("Show password");
    await act(async () => toggle.click());
    expect(input.type).toBe("text");
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    await act(async () => toggle.click());
    expect(input.type).toBe("password");
  });
});

describe.each(["en", "hi"] as const)("auth screens in %s", (locale) => {
  const screens: [string, () => React.ReactNode][] = [
    ["sign in", () => <LoginForm />],
    ["join", () => <RegisterForm />],
    ["reset password", () => <ForgotPasswordFlow />],
    ["verify email", () => <VerifyEmailCodeForm />],
    ["change password", () => <ChangePasswordForm />],
  ];
  it.each(screens)("%s has one H1 (or none for the card form), labelled fields and no axe violations", async (name, make) => {
    const view = await show(make(), locale);
    const h1s = view.container.querySelectorAll("h1");
    if (name !== "change password") expect(h1s).toHaveLength(1);
    for (const input of view.container.querySelectorAll<HTMLInputElement>("input:not([type=hidden]):not([type=radio]):not([type=checkbox])")) {
      expect(input.labels?.length, `${name}: #${input.id} has a label`).toBeGreaterThan(0);
    }
    // At most one primary submit per view.
    expect(view.container.querySelectorAll("button[type=submit]").length).toBeLessThanOrEqual(1);
    await expectNoViolations();
  });

  it("shows the screen's own words in the chosen language", async () => {
    const view = await show(<LoginForm />, locale);
    const en = await LOCALES.en.load();
    const h1 = view.container.querySelector("h1")!.textContent;
    if (locale === "en") expect(h1).toBe(en["auth.login.title"]);
    else {
      expect(h1).toBe((await LOCALES.hi.load())["auth.login.title"]);
      expect(h1).not.toBe(en["auth.login.title"]);
      expect(view.container.textContent).not.toContain("Forgot your password?");
    }
  });
});

describe("sign-in keeps its behaviour", () => {
  it("has a password manager friendly form, a reset link and no dead 'Remember me' control", async () => {
    const view = await show(<LoginForm next="/jobs" />);
    expect(view.container.querySelector<HTMLInputElement>("#email")!.autocomplete).toBe("email");
    expect(view.container.querySelector<HTMLInputElement>("#password")!.autocomplete).toBe("current-password");
    expect(view.container.querySelector("a[href='/forgot-password']")).not.toBeNull();
    expect(view.container.querySelector("a[href='/register']")).not.toBeNull();
    expect(view.container.textContent).not.toMatch(/remember me/i);
  });
});

describe("Join form password rules", () => {
  it("refuses 11 characters when the field is left, with the fix in the message, and keeps what was typed", async () => {
    const view = await show(<RegisterForm />);
    await act(async () => setValue("password", "abcdefghijk"));
    await act(async () => {
      view.container.querySelector<HTMLInputElement>("#password")!.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      view.container.querySelector<HTMLInputElement>("#password")!.blur();
    });
    await act(async () => {
      view.container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(text("#password-error")).toBe("Password is too short. Use at least 12 characters.");
    expect(view.container.querySelector<HTMLInputElement>("#password")!.value).toBe("abcdefghijk");
    // The error summary at the top lists it and links to the field.
    expect(view.container.querySelector("[role=alert] a[href='#password']")?.textContent).toBe("Password is too short. Use at least 12 characters.");
  });

  it("accepts 12 lowercase characters (no error under the field)", async () => {
    const view = await show(<RegisterForm />);
    await act(async () => setValue("password", "abcdefghijkl"));
    await act(async () => {
      view.container.querySelector<HTMLInputElement>("#password")!.blur();
      view.container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(view.container.querySelector("#password-error")).toBeNull();
  });
});
