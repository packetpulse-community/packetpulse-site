// @vitest-environment jsdom
// SCR-013 and SCR-037 (Document 3): every state of the list and the preferences form, in English and Hindi, with axe.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { I18nProvider } from "@/shared/i18n";
import { LOCALES } from "@/shared/i18n/locales";
import { NOTIFICATION_EVENTS } from "@packetpulse/types";
import { NotificationsList } from "./NotificationsList";
import { NotificationPreferencesForm } from "./NotificationPreferencesForm";
import { describeNotification } from "../lib/describe";

const api = vi.hoisted(() => ({ list: vi.fn(), markAllRead: vi.fn(), markRead: vi.fn(), getPreferences: vi.fn(), updatePreferences: vi.fn(), confirmWhatsappNumber: vi.fn() }));
vi.mock("../api/notifications.api", async (orig) => ({ ...(await orig<typeof import("../api/notifications.api")>()), notificationsApi: api }));
vi.mock("next/link", () => ({ default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => <a href={href} {...r}>{children}</a> }));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = "";
  vi.clearAllMocks();
});
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });

async function show(code: "en" | "hi", ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  mounted = await render(
    <QueryClientProvider client={qc}>
      <I18nProvider locale={code} messages={await LOCALES[code].load()}>
        <main>
          <h1>Notifications</h1>
          {ui}
        </main>
      </I18nProvider>
    </QueryClientProvider>,
  );
  await tick();
}

const item = (over: object = {}) => ({ id: "n1", type: "forum_reply", payload: { threadTitle: "OSPF DR", threadId: "t1" }, readAt: null, createdAt: "2026-11-20T10:00:00Z", ...over });
const list = (items: unknown[], unread = items.length) => ({ items, unreadCount: unread, page: 1, pageSize: 20, total: items.length });

describe.each(["en", "hi"] as const)("SCR-013 notifications list (%s)", (code) => {
  it("lists items with an unread marker in words, Mark all read, and no axe violations", async () => {
    api.list.mockResolvedValue(list([item(), item({ id: "n2", readAt: "2026-11-21T00:00:00Z" })], 1));
    await show(code, <NotificationsList />);
    expect(document.querySelectorAll("li")).toHaveLength(2);
    expect(document.querySelectorAll("li .sr-only")).toHaveLength(1); // only the unread item has the word
    expect(document.querySelector("time")?.textContent).toMatch(/2026/);
    expect(document.body.textContent).toContain(code === "en" ? "Mark all read" : "सब पढ़ा हुआ चिह्नित करें");
    await expectNoViolations(document.body);
  });

  it("empty: says what this is, why it is empty and offers one action", async () => {
    api.list.mockResolvedValue(list([]));
    await show(code, <NotificationsList />);
    expect(document.querySelectorAll('a[href="/dashboard"]')).toHaveLength(1);
    await expectNoViolations(document.body);
  });

  it("error: an alert with a retry that loads again", async () => {
    api.list.mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce(list([item()]));
    await show(code, <NotificationsList />);
    expect(document.querySelector('[role="alert"]')).toBeTruthy();
    await expectNoViolations(document.body);
    await act(async () => (document.querySelector('[role="alert"] button') as HTMLElement).click());
    await tick();
    expect(document.querySelectorAll("li")).toHaveLength(1);
  });

  it("a failed Mark all read keeps the list and says so inline", async () => {
    api.list.mockResolvedValue(list([item()]));
    api.markAllRead.mockRejectedValue(new Error("x"));
    await show(code, <NotificationsList />);
    const button = [...document.querySelectorAll("button")].find((b) => /Mark all|सब पढ़ा/.test(b.textContent ?? ""))!;
    await act(async () => button.click());
    await tick();
    expect(document.querySelector('[role="alert"]')?.textContent).toMatch(/⚠/);
    expect(document.querySelectorAll("li")).toHaveLength(1);
  });
});

describe("notification sentences", () => {
  it("never print the payload's other fields (no sensitive data in previews)", () => {
    expect(describeNotification("forum_reply", { threadTitle: "OSPF", email: "a@b.test", token: "secret" })).toBe('New reply on "OSPF"');
    expect(describeNotification("unknown", {})).toBe("You have a new notification");
  });
});

function prefs() {
  return {
    events: NOTIFICATION_EVENTS.map((e) => ({
      type: e.type, label: e.label, description: e.description, critical: e.critical, emitted: e.emitted, criticalCondition: e.criticalCondition,
      channels: {
        in_app: { allowed: true, enabled: true, locked: true },
        email: { allowed: e.channels.email.allowed, enabled: true, locked: e.critical && e.channels.email.allowed },
        whatsapp: { allowed: e.channels.whatsapp.allowed, enabled: false, locked: false },
      },
    })),
    quietHoursEnabled: false, quietHoursStart: "22:00", quietHoursEnd: "07:00", timezone: "Asia/Kolkata", digestFrequency: "off", marketingOptIn: false,
    dailyCap: 5, whatsapp: { optIn: false, numberMasked: null, confirmedAt: null, confirmationRequestedAt: null, providerConfigured: false },
  };
}

describe.each(["en", "hi"] as const)("SCR-037 notification preferences (%s)", (code) => {
  it("shows every event with labelled channels, always-on notes, and passes axe", async () => {
    api.getPreferences.mockResolvedValue(prefs());
    await show(code, <NotificationPreferencesForm />);
    expect(document.querySelectorAll("fieldset").length).toBeGreaterThanOrEqual(NOTIFICATION_EVENTS.length);
    expect(document.querySelector("table")).toBeNull(); // stacked cards at every width, no table to overflow
    const save = [...document.querySelectorAll("button")].find((b) => b.type === "submit")!;
    expect(save.disabled).toBe(true); // nothing changed yet
    if (code === "hi") expect(document.body.textContent).toContain("शांत समय");
    await expectNoViolations(document.body);
  });

  it("a failed load shows the error state with retry", async () => {
    api.getPreferences.mockRejectedValue(new Error("x"));
    await show(code, <NotificationPreferencesForm />);
    expect(document.querySelector('[role="alert"] button')).toBeTruthy();
    await expectNoViolations(document.body);
  });
});
