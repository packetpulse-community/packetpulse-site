import { cn } from "@/shared/utils/cn";

// A read-only table that follows Doc 2 s7: "Below 768 px a table becomes stacked cards, with the key fact first."
// The first cell of each row is the key fact (the row header). From 768 px it is a real table; below that the same rows are
// a list of cards. The inactive version is hidden with CSS (display: none), so assistive technology reads one version only.
export interface FactTableProps {
  /** Accessible name, read as the table caption. */
  caption: string;
  headers: string[];
  /** Each row: the key fact first, then one cell per remaining header. */
  rows: React.ReactNode[][];
  /** Right-align these column indexes (money). */
  alignEnd?: number[];
  testId?: string;
  className?: string;
}

export function FactTable({ caption, headers, rows, alignEnd = [], testId, className }: FactTableProps) {
  return (
    <div className={className}>
      <div className="hidden overflow-hidden rounded-grove-card border border-border md:block">
        <table className="w-full border-collapse text-left text-small" data-testid={testId}>
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-surface-subtle text-text">
            <tr>
              {headers.map((h, i) => (
                <th key={h} scope="col" className={cn("px-4 py-3 font-semibold", alignEnd.includes(i) && "text-right")}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-surface">
            {rows.map((cells, r) => (
              <tr key={r}>
                {cells.map((cell, i) =>
                  i === 0 ? (
                    <th key={i} scope="row" className="px-4 py-3 font-medium text-text">
                      {cell}
                    </th>
                  ) : (
                    <td key={i} className={cn("px-4 py-3 text-text-secondary", alignEnd.includes(i) && "text-right")}>
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-col gap-3 md:hidden" aria-label={caption}>
        {rows.map((cells, r) => (
          <li key={r} className="flex flex-col gap-2 rounded-grove-card border border-border bg-surface p-4">
            <p className="text-card-title text-text">{cells[0]}</p>
            <dl className="grid gap-2 text-small">
              {cells.slice(1).map((cell, i) => (
                <div key={i} className="flex flex-col gap-0.5">
                  <dt className="font-medium text-text">{headers[i + 1]}</dt>
                  <dd className="text-text-secondary">{cell}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
