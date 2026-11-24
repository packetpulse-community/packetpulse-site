export function CalloutBox({
  title,
  description,
  children,
  headingLevel: Heading = "h3",
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
  /** h3 under a section heading; h2 when the callout follows the page title directly (no skipped levels, Document 2 section 13). */
  headingLevel?: "h2" | "h3";
}) {
  return (
    <div className="flex flex-col gap-3 rounded-grove-card border border-border bg-surface p-6">
      <Heading className="text-lg font-semibold text-primary-text">{title}</Heading>
      <p className="text-sm text-muted-foreground">{description}</p>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </div>
  );
}
