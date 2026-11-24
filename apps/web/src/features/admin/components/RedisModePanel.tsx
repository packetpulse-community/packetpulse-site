"use client";

import { useQuery } from "@tanstack/react-query";
import type { AdminFeatureFlag } from "@packetpulse/types";
import { useAuth } from "@/shared/auth/AuthProvider";
import { redisModeApi } from "@/features/admin/api/admin.api";
import { FeatureSwitch } from "@/features/feature-flags/components/FeatureSwitch";
import { Badge } from "@/shared/ui/primitives/Badge";
import { Card } from "@/shared/ui/primitives/Card";

export const REDIS_FLAG_KEY = "infrastructure.redis";
export const REDIS_STATUS_KEY = ["admin", "infrastructure", "redis"] as const;

const SOURCE_LABEL = { env: "the REDIS_MODE setting", flag: "this switch", default: "the default" } as const;

// The infrastructure.redis switch. Unlike the other switches it is not applied while the backend runs:
// the mode is read once when the backend starts. So the panel shows what the backend is running now,
// what the switch will make it run after the next restart, and what is waiting in each queue.
export function RedisModePanel({ flag, onToggle }: { flag: AdminFeatureFlag; onToggle: (next: boolean) => void }) {
  const auth = useAuth();
  const isSuperAdmin = auth?.roles.includes("super_admin") ?? false;
  const { data, isPending, isError } = useQuery({ queryKey: REDIS_STATUS_KEY, queryFn: redisModeApi.status });
  const titleId = `ff-title-${flag.key}`;
  const descId = `ff-desc-${flag.key}`;

  return (
    <Card variant="glass" className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id={titleId} className="font-mono text-sm font-semibold">
              {flag.key}
            </h2>
            <Badge variant="outline" size="sm">
              Super admin only
            </Badge>
          </div>
          <p id={descId} className="mt-1 text-sm text-muted-foreground">
            {flag.description}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm" aria-hidden="true">
            {flag.enabled ? "On" : "Off"}
          </span>
          <FeatureSwitch labelledBy={titleId} describedBy={descId} checked={flag.enabled} onChange={onToggle} disabled={!isSuperAdmin} />
        </div>
      </div>
      {!isSuperAdmin && <p className="text-sm text-muted-foreground">Only a super admin can change this switch. You can see its state.</p>}

      {isPending && <p className="text-sm text-muted-foreground">Loading the current mode…</p>}
      {isError && (
        <p role="alert" className="text-sm text-destructive">
          We could not load the Redis status. The switch itself is unaffected.
        </p>
      )}
      {data && (
        <>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase text-muted-foreground">Current mode (running now)</dt>
              <dd className="mt-1 flex items-center gap-2 text-sm font-medium">
                <Badge variant={data.current.mode === "on" ? "success" : "outline"} size="sm">
                  {data.current.mode === "on" ? "Redis on" : "Redis off"}
                </Badge>
                <span className="text-muted-foreground">from {SOURCE_LABEL[data.current.source]}; jobs run from {data.driver === "bullmq" ? "Redis" : "the database"}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-muted-foreground">Pending mode (after the next restart)</dt>
              <dd className="mt-1 flex items-center gap-2 text-sm font-medium">
                <Badge variant={data.pending.mode === "on" ? "success" : "outline"} size="sm">
                  {data.pending.mode === "on" ? "Redis on" : "Redis off"}
                </Badge>
                {data.envOverride && <span className="text-muted-foreground">fixed by the REDIS_MODE setting, which wins over this switch</span>}
              </dd>
            </div>
          </dl>
          <p role="status" className="rounded-grove-control border border-border bg-muted/40 p-3 text-sm">
            {data.restartRequired
              ? "A change is waiting. The backend reads this switch only when it starts, so the pending mode applies after the next restart or deploy."
              : "Current and pending modes are the same. A change to this switch applies after the next restart or deploy, not at once."}
          </p>
          <div>
            <h3 className="text-sm font-medium">Jobs in each queue</h3>
            <p className="text-xs text-muted-foreground">
              Waiting jobs are due now; delayed jobs are scheduled for later (for example emails held for quiet hours). Switching modes does not move them: check these numbers
              before you switch off, and expect delayed jobs to wait until the mode that holds them runs again.
            </p>
            <table className="mt-2 w-full text-left text-sm">
              <caption className="sr-only">Jobs per queue</caption>
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th scope="col" className="py-1 pr-3 font-medium">Queue</th>
                  <th scope="col" className="py-1 pr-3 font-medium">Waiting</th>
                  <th scope="col" className="py-1 pr-3 font-medium">Delayed</th>
                  <th scope="col" className="py-1 pr-3 font-medium">Active</th>
                  <th scope="col" className="py-1 font-medium">Failed</th>
                </tr>
              </thead>
              <tbody>
                {data.queues.map((q) => (
                  <tr key={q.queue} className="border-t border-border">
                    <th scope="row" className="py-1 pr-3 font-mono text-xs font-normal">{q.queue}</th>
                    <td className="py-1 pr-3">{q.waiting}</td>
                    <td className="py-1 pr-3">{q.delayed}</td>
                    <td className="py-1 pr-3">{q.active}</td>
                    <td className="py-1">{q.failed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.openJobs > 0 && data.pending.mode === "off" && data.current.mode === "on" && (
              <p className="mt-2 text-sm text-destructive">
                {data.openJobs} job{data.openJobs === 1 ? " is" : "s are"} still waiting in Redis. They stay in Redis and are not run while Redis is off. Let the queues empty before you restart.
              </p>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
