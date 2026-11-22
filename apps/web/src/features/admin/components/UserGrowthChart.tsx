"use client";

import { ChartFrame } from "@/shared/ui/charts";

interface UserGrowthChartProps {
  data: { date: string; count: number }[];
}

// Real bar chart from actual registration counts, fed by AdminAnalytics.registrationTrend (a day-bucketed
// aggregate). Wrapped in ChartFrame: title, unit, a text summary and a data table alternative
// (Document 2 section 10). The bars use the Community module accent (a series colour, not a status colour).
export function UserGrowthChart({ data }: UserGrowthChartProps) {
  const total = data.reduce((sum, p) => sum + p.count, 0);
  const peak = data.reduce<{ date: string; count: number } | null>((best, p) => (best === null || p.count > best.count ? p : best), null);
  const max = Math.max(...data.map((p) => p.count), 1);
  const labelEvery = Math.max(1, Math.ceil(data.length / 8));
  const summary =
    data.length === 0
      ? "No registrations in this window."
      : `${total.toLocaleString("en-IN")} new registrations over ${data.length} ${data.length === 1 ? "day" : "days"}. The busiest day was ${peak!.date} with ${peak!.count.toLocaleString("en-IN")}.`;

  return (
    <ChartFrame
      title="User growth"
      unit="New registrations per day"
      summary={summary}
      table={{ columns: ["Date", "New registrations"], rows: data.map((p) => [p.date, p.count]) }}
      empty={<p className="text-small text-text-secondary">No registrations in this window.</p>}
      legend={
        <p className="flex items-center gap-2 text-small text-text-secondary">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-module-community" /> New registrations (highest day: {max.toLocaleString("en-IN")})
        </p>
      }
    >
      <div aria-hidden="true">
        <div className="flex items-end gap-1" style={{ height: 160 }}>
          {data.map((point) => (
            <div
              key={point.date}
              title={`${point.date}: ${point.count}`}
              className="flex-1 rounded-t-grove-tag bg-module-community"
              style={{ height: `${(point.count / max) * 100}%`, minHeight: 2 }}
            />
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-text-secondary">
          {data.map((point, i) => (
            <span key={point.date} className="flex-1 text-center">
              {i % labelEvery === 0 ? point.date.slice(5) : ""}
            </span>
          ))}
        </div>
      </div>
    </ChartFrame>
  );
}
