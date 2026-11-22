import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/shared/auth/session";
import { NotificationsList } from "@/features/notifications/components/NotificationsList";
import { BellRing } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

export const metadata = { title: "Notifications" };

// SCR-013
export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader icon={BellRing} title="Notifications" description={<>What happened on your account and content.{" "}
          <Link href="/settings/notifications" className="text-primary-text underline underline-offset-4 hover:no-underline">
            Change what you get by email
          </Link>
          .</>} />
      <NotificationsList />
    </div>
  );
}
