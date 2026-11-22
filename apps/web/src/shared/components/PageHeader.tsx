import type { LucideIcon } from "lucide-react";
import { cn } from "@/shared/utils/cn";

// The one page header (Document 2 section 7, G3): "Icon tile, one H1, short description, at most one
// primary action on the right". DES-008: one primary action per view, so `action` is a single node.
// The tile takes the active module's accent through data-module (module-scope.css); with no module it
// is the brand. Page heading type is 30 to 48 px, weight 700, fluid, balanced wrap. Breadcrumbs for pages
// deeper than two levels come from the shell (Breadcrumbs), above this header.
export interface PageHeaderProps {
  /** Lucide icon for the tile (22 px, decorative: hidden from assistive technology). */
  icon: LucideIcon;
  /** The page's single H1. */
  title: React.ReactNode;
  /** One short sentence. May contain a link. */
  description?: React.ReactNode;
  /** At most one primary action, shown on the right (below the text on phones). */
  action?: React.ReactNode;
  /** Heading element. Pages use the default h1; only a showcase that shows several headers uses h2 or h3. */
  as?: "h1" | "h2" | "h3";
  className?: string;
}

export function PageHeader({ icon: Icon, title, description, action, as: Heading = "h1", className }: PageHeaderProps) {
  return (
    <header className={cn("flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between", className)}>
      <div className="flex min-w-0 items-start gap-4">
        <span
          aria-hidden="true"
          className="module-tile flex h-12 w-12 shrink-0 items-center justify-center rounded-grove-control"
        >
          <Icon className="h-[22px] w-[22px]" strokeWidth={1.8} />
        </span>
        <div className="min-w-0">
          <Heading className="text-page break-words text-text">{title}</Heading>
          {description && <p className="mt-1 max-w-[65ch] text-body text-text-secondary">{description}</p>}
        </div>
      </div>
      {action && <div className="flex shrink-0 items-center gap-2 sm:pt-1">{action}</div>}
    </header>
  );
}
