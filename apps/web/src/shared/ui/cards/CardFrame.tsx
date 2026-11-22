import Link from "next/link";
import { cn } from "@/shared/utils/cn";

// Common card anatomy (Document 2 section 8): surface background, 1 px border, 14 px radius, 20 px padding
// (16 on mobile), 10 to 12 px gap, title first, supporting text, then actions.
// Informational cards are not clickable and have no hover state. Interactive cards have a hover tint, a
// visible focus ring, ONE main link, and nested controls that sit above it (relative z-10).
export const CARD_BASE = "flex flex-col gap-3 rounded-grove-card border border-border bg-surface p-4 text-text sm:p-5";
export const CARD_INTERACTIVE =
  "relative transition-colors hover:bg-surface-subtle focus-within:ring-[3px] focus-within:ring-grove-focus focus-within:ring-offset-2 focus-within:ring-offset-grove-page";

type HeadingLevel = "h2" | "h3" | "h4";

export function CardFrame({
  as: Tag = "article",
  interactive = false,
  className,
  ...props
}: React.HTMLAttributes<HTMLElement> & { as?: "article" | "div" | "li" | "section"; interactive?: boolean }) {
  return <Tag className={cn(CARD_BASE, interactive && CARD_INTERACTIVE, className)} {...props} />;
}

/** Card heading: 17/24, weight 600. Wrap in a main link for interactive cards. */
export function CardHeading({
  as: Tag = "h2",
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement> & { as?: HeadingLevel }) {
  return <Tag className={cn("text-card-title text-text [overflow-wrap:anywhere] line-clamp-2", className)} {...props} />;
}

/**
 * The one main link of an interactive card; its ::after stretches over the whole card. The link is the
 * title text so its accessible name is the title. Focus is shown by the card's focus ring.
 */
export function CardLink({
  href,
  children,
  className,
  onClick,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn("after:absolute after:inset-0 after:rounded-grove-card hover:underline focus-visible:outline-none", className)}
    >
      {children}
    </Link>
  );
}

/** A row of actions. Nested controls get `relative z-10` so they stay clickable above the main link. */
export function CardActions({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("relative z-10 mt-auto flex flex-wrap items-center gap-2 pt-1", className)} {...props} />;
}

export function CardMeta({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-small text-text-secondary", className)} {...props} />;
}

export function Chip({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-grove-pill border border-border bg-surface-subtle px-2.5 py-0.5 text-xs font-medium text-text",
        className,
      )}
      {...props}
    />
  );
}

/** Initials on a soft module tint when there is no photo; the accessible name is the person's name. */
export function Avatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return src ? (
    <img src={src} alt={name} className={cn("h-10 w-10 shrink-0 rounded-full object-cover", className)} />
  ) : (
    <span
      role="img"
      aria-label={name}
      className={cn("module-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold", className)}
    >
      <span aria-hidden="true">{initials}</span>
    </span>
  );
}
