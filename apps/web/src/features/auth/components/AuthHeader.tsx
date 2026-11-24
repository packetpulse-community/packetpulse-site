import type { LucideIcon } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

// The auth screens' page header (Document 2 section 7): icon tile, one H1, one short description. The single
// primary action of each screen is the form's submit button, so the header carries none.
export function AuthHeader({ icon, title, description }: { icon: LucideIcon; title: string; description?: React.ReactNode }) {
  return <PageHeader icon={icon} title={title} description={description} />;
}
