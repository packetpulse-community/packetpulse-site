import type { DataRequestView } from "@packetpulse/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/primitives/Card";
import { StatusChip } from "@/shared/ui/primitives/StatusChip";
import { formatDateTime, requestStage } from "../lib/data-rights-logic";

// SCR-038: "requests show Open, In progress, Done". The latest request of each kind, with its stage in words.
export function RequestsPanel({ requests }: { requests: (DataRequestView | null)[] }) {
  const rows = requests.filter((r): r is DataRequestView => r !== null).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  return (
    <Card id="requests" aria-labelledby="requests-title">
      <CardHeader>
        <CardTitle id="requests-title">Your requests</CardTitle>
        <CardDescription>Each request is Open until we start it, In progress while we work on it, and Done when it is finished.</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-text-secondary">You have not made a request yet. Ask for a copy of your data, or delete your account, below.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {rows.map((r) => {
              const { stage, tone } = requestStage(r);
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                  <span>
                    <span className="font-medium">{r.kind === "export" ? "Copy of my data" : "Delete my account"}</span>
                    <span className="block text-xs text-text-secondary">Requested {formatDateTime(r.requestedAt)}</span>
                  </span>
                  <StatusChip tone={tone}>{stage}</StatusChip>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
