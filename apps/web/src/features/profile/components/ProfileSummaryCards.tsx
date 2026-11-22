import { Check, Circle } from "lucide-react";
import type { ProfileSummary } from "@packetpulse/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/primitives/Card";
import { StatusChip } from "@/shared/ui/primitives/StatusChip";

// PRD-008: "Profile completeness and recruiter readiness are shown separately; readiness is never a
// hiring guarantee". Two cards, two meanings: completeness is how much of the profile is filled in;
// readiness is a short checklist for recruiters. Neither colour nor position carries the status alone:
// every item says "Done" or "Not yet" in words.
export function CompletenessCard({ summary }: { summary: ProfileSummary }) {
  const { percent, done, total, items } = summary.completeness;
  return (
    <Card aria-labelledby="completeness-title">
      <CardHeader>
        <CardTitle id="completeness-title">Profile completeness</CardTitle>
        <CardDescription>How much of your profile is filled in. {done} of {total} items.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div>
          <p className="text-2xl font-semibold" data-testid="completeness-percent">
            {percent}% complete
          </p>
          <div
            role="progressbar"
            aria-label="Profile completeness"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="mt-2 h-2 w-full overflow-hidden rounded-grove-pill bg-grove-subtle"
          >
            <div className="h-full bg-primary" style={{ width: `${percent}%` }} />
          </div>
        </div>
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {items.map((item) => (
            <li key={item.key} className="flex items-center gap-2">
              {item.done ? <Check aria-hidden="true" className="h-4 w-4 text-state-success" /> : <Circle aria-hidden="true" className="h-4 w-4 text-muted-foreground" />}
              <span>
                {item.label}
                {!item.required && <span className="text-muted-foreground"> (optional)</span>}
                <span className="sr-only">{item.done ? ": done" : ": not yet"}</span>
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

export function ReadinessCard({ summary }: { summary: ProfileSummary }) {
  const { ready, criteria, disclaimer, note } = summary.readiness;
  return (
    <Card aria-labelledby="readiness-title">
      <CardHeader>
        <CardTitle id="readiness-title">Recruiter readiness</CardTitle>
        <CardDescription>A short checklist of what recruiters look for. It is separate from how complete your profile is.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div>
          <StatusChip tone={ready ? "success" : "warning"}>{ready ? "Ready for recruiters" : "Not ready yet"}</StatusChip>
        </div>
        <ul className="flex flex-col gap-1 text-sm">
          {criteria.map((c) => (
            <li key={c.key} className="flex items-center gap-2">
              {c.done ? <Check aria-hidden="true" className="h-4 w-4 text-state-success" /> : <Circle aria-hidden="true" className="h-4 w-4 text-muted-foreground" />}
              <span>
                {c.label}
                <span className="text-muted-foreground">{c.done ? ": done" : ": not yet"}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="text-sm font-medium">{disclaimer}</p>
        <p className="text-xs text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  );
}
