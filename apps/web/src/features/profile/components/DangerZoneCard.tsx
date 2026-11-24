import Link from "next/link";
import { CardFrame, CardHeading, CardMeta } from "@/shared/ui/cards/CardFrame";
import { buttonVariants } from "@/shared/ui/primitives/Button";

// Deleting an account is no longer a one-click dialog: it has a password step, a 30-day grace
// period and a list of what is erased (TASK-046, SCR-038), all on the data-rights page.
// Labels arrive translated from the page, so this stays a server component.
export function DangerZoneCard({ title, description, action }: { title: string; description: string; action: string }) {
  return <LinkCard href="/settings/data-rights" title={title} description={description} action={action} />;
}

/** An informational card with one secondary link (Document 2 section 8: informational cards are not clickable). */
export function LinkCard({ href, title, description, action }: { href: string; title: string; description: string; action: string }) {
  return (
    <CardFrame as="section">
      <CardHeading>{title}</CardHeading>
      <CardMeta>{description}</CardMeta>
      <div>
        <Link href={href} className={buttonVariants({ variant: "outline" })}>
          {action}
        </Link>
      </div>
    </CardFrame>
  );
}
