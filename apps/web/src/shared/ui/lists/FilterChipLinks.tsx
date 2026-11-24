import Link from "next/link";
import { X } from "lucide-react";

// Active filters as removable chips with "Clear all" (Document 2 section 10: "filters shown as removable chips
// with a Clear all"). Each chip is a link to the same list without that filter, so the list works without
// script, the filter state lives in the URL (kept when returning from a detail page) and the browser Back
// button behaves. Labels arrive already translated, so server and client pages can both use it.
export interface FilterChipLink {
  id: string;
  /** For example "Type: Production issue". */
  label: string;
  /** The same list without this filter. */
  removeHref: string;
}

export function FilterChipLinks({
  chips,
  clearHref,
  clearLabel,
  removeLabel,
  groupLabel,
}: {
  chips: FilterChipLink[];
  clearHref: string;
  /** "Clear all" */
  clearLabel: string;
  /** Receives the chip label: "Remove filter {label}". */
  removeLabel: (label: string) => string;
  /** Accessible name of the group: "Active filters". */
  groupLabel: string;
}) {
  if (chips.length === 0) return null;
  return (
    <ul aria-label={groupLabel} className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <li key={chip.id}>
          <Link
            href={chip.removeHref}
            aria-label={removeLabel(chip.label)}
            className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-grove-pill border border-control bg-surface-subtle px-3 py-1 text-small text-text hover:bg-surface focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus focus-visible:ring-offset-2"
          >
            <span className="min-w-0 [overflow-wrap:anywhere]">{chip.label}</span>
            <X aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          </Link>
        </li>
      ))}
      <li>
        <Link
          href={clearHref}
          className="inline-flex min-h-8 items-center rounded-grove-pill px-2 text-small font-medium text-primary-text underline underline-offset-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus"
        >
          {clearLabel}
        </Link>
      </li>
    </ul>
  );
}
