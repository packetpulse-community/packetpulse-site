import type { LucideIcon } from "lucide-react";
import { MetricCard } from "@/shared/ui/cards";

interface StatsCardProps {
  title: string;
  value: number;
  icon: LucideIcon;
  /** What the number counts (Document 2 section 8: every number has a definition). */
  definition: string;
  /** The period, for example "In the selected date range". */
  context?: string;
  highlight?: boolean;
  href?: string;
}

// Admin metric: the shared MetricCard (label, mono value, context, definition; drill in).
export function StatsCard({ title, value, icon, definition, context, highlight = false, href }: StatsCardProps) {
  return (
    <MetricCard
      label={title}
      value={value}
      icon={icon}
      definition={definition}
      context={context}
      href={href}
      attention={highlight && value > 0}
    />
  );
}
