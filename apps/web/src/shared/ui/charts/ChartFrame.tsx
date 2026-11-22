"use client";

import { BarChart3, Table2 } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/shared/utils/cn";

// Chart wrapper (Document 2 section 10, G11): "Title, unit, a text summary, direct labels or a legend, and
// a data table alternative; never color alone; series colors come from module accents, not status colors."
// The frame is a figure with a heading, the unit, the summary in words, the chart, an optional legend and
// a button that swaps the chart for a table of the same numbers.
export interface ChartFrameProps {
  title: string;
  /** What the numbers are: "New registrations per day". */
  unit: string;
  /** The finding in words, for people who cannot see the chart. Required. */
  summary: string;
  /** The data table alternative. Required: every chart has one. */
  table: { caption?: string; columns: string[]; rows: (string | number)[][] };
  /** Legend or direct labels, drawn by the caller beside the chart. */
  legend?: React.ReactNode;
  /** The chart. Mark an SVG role="img" with a name, or aria-hidden when the summary and table cover it. */
  children: React.ReactNode;
  headingLevel?: "h2" | "h3" | "h4";
  /** Shown instead of the chart when there is no data. */
  empty?: React.ReactNode;
  className?: string;
}

export function ChartFrame({ title, unit, summary, table, legend, children, headingLevel: Heading = "h2", empty, className }: ChartFrameProps) {
  const id = useId();
  const [view, setView] = useState<"chart" | "table">("chart");
  const hasData = table.rows.length > 0;
  return (
    <figure
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-summary`}
      className={cn("flex flex-col gap-3 rounded-grove-card border border-border bg-surface p-4 text-text sm:p-5", className)}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <Heading id={`${id}-title`} className="text-card-title">
            {title}
          </Heading>
          <p className="text-small text-text-secondary">Unit: {unit}</p>
        </div>
        {hasData && (
          <button
            type="button"
            aria-pressed={view === "table"}
            onClick={() => setView((v) => (v === "chart" ? "table" : "chart"))}
            className="inline-flex min-h-10 items-center gap-2 rounded-grove-control border border-control bg-surface px-3 text-sm font-medium text-text hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus focus-visible:ring-offset-2 [@media(pointer:coarse)]:min-h-11"
          >
            {view === "chart" ? <Table2 className="h-4 w-4" aria-hidden="true" /> : <BarChart3 className="h-4 w-4" aria-hidden="true" />}
            {view === "chart" ? "Show data table" : "Show chart"}
          </button>
        )}
      </div>
      <p id={`${id}-summary`} className="text-body">
        {summary}
      </p>
      {!hasData ? (
        (empty ?? <p className="text-small text-text-secondary">There is no data to chart yet.</p>)
      ) : view === "chart" ? (
        <div className="flex flex-col gap-3">
          {children}
          {legend}
        </div>
      ) : (
        <div className="max-h-80 overflow-auto rounded-grove-control border border-border" tabIndex={0} role="region" aria-label={`${title}: data table`}>
          <table className="w-full text-left text-sm tabular-nums">
            <caption className="sr-only">{table.caption ?? `${title} (${unit})`}</caption>
            <thead className="sticky top-0 bg-surface-subtle">
              <tr>
                {table.columns.map((c) => (
                  <th key={c} scope="col" className="px-3 py-2 font-medium text-text-secondary">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {table.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((v, j) => (
                    <td key={j} className={cn("px-3 py-2", j === 0 && "font-medium")}>
                      {typeof v === "number" ? v.toLocaleString("en-IN") : v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
}
