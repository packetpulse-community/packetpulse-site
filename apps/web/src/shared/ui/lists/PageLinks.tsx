import Link from "next/link";

// Previous / Next as links with the total stated in text (Document 2 section 10: "pagination states the total
// count"; section 12: large lists paginate with a count). Server-renderable; the page number lives in the URL.
export function PageLinks({
  summary,
  prevHref,
  nextHref,
  prevLabel,
  nextLabel,
  navLabel,
}: {
  /** "Showing 1 to 10 of 42 questions" */
  summary: string;
  prevHref?: string;
  nextHref?: string;
  prevLabel: string;
  nextLabel: string;
  navLabel: string;
}) {
  const link =
    "inline-flex min-h-10 items-center rounded-grove-control border border-control bg-surface px-4 text-sm font-medium text-text hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus focus-visible:ring-offset-2 [@media(pointer:coarse)]:min-h-11";
  const off = "inline-flex min-h-10 items-center rounded-grove-control border border-border px-4 text-sm font-medium opacity-50";
  return (
    <nav aria-label={navLabel} className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-small text-text-secondary tabular-nums">{summary}</p>
      <div className="flex gap-2">
        {prevHref ? (
          <Link href={prevHref} rel="prev" className={link}>
            {prevLabel}
          </Link>
        ) : (
          <span aria-disabled="true" className={off}>
            {prevLabel}
          </span>
        )}
        {nextHref ? (
          <Link href={nextHref} rel="next" className={link}>
            {nextLabel}
          </Link>
        ) : (
          <span aria-disabled="true" className={off}>
            {nextLabel}
          </span>
        )}
      </div>
    </nav>
  );
}
