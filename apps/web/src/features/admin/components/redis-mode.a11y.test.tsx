// @vitest-environment jsdom
// Owner request 24 Nov 2026: the Redis switch shows current and pending mode, queue depth, and that a change applies after the next restart.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AdminFeatureFlag, RedisModeStatus } from "@packetpulse/types";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { RedisModePanel } from "./RedisModePanel";

const api = vi.hoisted(() => ({ status: vi.fn() }));
vi.mock("@/features/admin/api/admin.api", async (orig) => ({ ...(await orig<typeof import("@/features/admin/api/admin.api")>()), redisModeApi: api }));
const auth = vi.hoisted(() => ({ roles: ["super_admin"] as string[], permissions: [] as string[] }));
vi.mock("@/shared/auth/AuthProvider", () => ({ useAuth: () => auth }));

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = "";
  vi.clearAllMocks();
  auth.roles = ["super_admin"];
});
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });

const flag = (enabled: boolean): AdminFeatureFlag => ({
  key: "infrastructure.redis", description: "Switch description.", defaultValue: true, enabled, overridden: !enabled, public: false,
  changePermission: "infrastructure:manage", source: enabled ? "default" : "override", updatedAt: null, updatedBy: null,
});
const status = (over: Partial<RedisModeStatus> = {}): RedisModeStatus => ({
  current: { mode: "on", source: "default" }, pending: { mode: "off", updatedAt: null, updatedBy: null }, envOverride: false, driver: "bullmq", restartRequired: true,
  queues: [
    { queue: "email", waiting: 2, delayed: 5, active: 0, failed: 0 },
    { queue: "fanout", waiting: 0, delayed: 0, active: 0, failed: 1 },
  ],
  openJobs: 7, ...over,
});

async function show(enabled: boolean) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  mounted = await render(
    <QueryClientProvider client={qc}>
      <main>
        <h1>Feature switches</h1>
        <RedisModePanel flag={flag(enabled)} onToggle={() => undefined} />
      </main>
    </QueryClientProvider>,
  );
  await tick();
}

describe("Redis mode panel", () => {
  it("shows current and pending mode, waiting and delayed jobs per queue, and that a restart is needed", async () => {
    api.status.mockResolvedValue(status());
    await show(false);
    const text = document.body.textContent ?? "";
    expect(text).toContain("Current mode (running now)");
    expect(text).toContain("Pending mode (after the next restart)");
    expect(text).toContain("applies after the next restart or deploy");
    expect(text).toContain("7 jobs are still waiting in Redis");
    const rows = [...document.querySelectorAll("tbody tr")].map((r) => r.textContent);
    expect(rows[0]).toContain("email");
    expect(rows[0]).toContain("5");
    await expectNoViolations(document.body);
  });

  it("says so when current and pending are the same, and the switch stays usable for a super admin", async () => {
    api.status.mockResolvedValue(status({ pending: { mode: "on", updatedAt: null, updatedBy: null }, restartRequired: false, openJobs: 0 }));
    await show(true);
    expect(document.body.textContent).toContain("Current and pending modes are the same");
    expect(document.querySelector('[role="switch"]')?.hasAttribute("disabled")).toBe(false);
    await expectNoViolations(document.body);
  });

  it("disables the switch for an ordinary admin and explains why", async () => {
    auth.roles = ["admin"];
    api.status.mockResolvedValue(status({ restartRequired: false, pending: { mode: "on", updatedAt: null, updatedBy: null }, openJobs: 0 }));
    await show(true);
    expect(document.querySelector('[role="switch"]')?.hasAttribute("disabled")).toBe(true);
    expect(document.body.textContent).toContain("Only a super admin can change this switch");
    await expectNoViolations(document.body);
  });

  it("explains that the environment setting wins", async () => {
    api.status.mockResolvedValue(status({ envOverride: true, current: { mode: "off", source: "env" }, driver: "postgres", restartRequired: false, pending: { mode: "off", updatedAt: null, updatedBy: null }, openJobs: 0 }));
    await show(false);
    expect(document.body.textContent).toContain("fixed by the REDIS_MODE setting");
    expect(document.body.textContent).toContain("jobs run from the database");
  });

  it("an error loading the status says so without touching the switch", async () => {
    api.status.mockRejectedValue(new Error("down"));
    await show(true);
    expect(document.querySelector('[role="alert"]')?.textContent).toContain("could not load the Redis status");
  });
});
