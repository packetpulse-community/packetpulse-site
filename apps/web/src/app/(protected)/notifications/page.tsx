import { redirect } from "next/navigation";
import Link from "next/link";
import { BellRing } from "lucide-react";
import { getCurrentUser } from "@/shared/auth/session";
import { NotificationsList } from "@/features/notifications/components/NotificationsList";
import { PageHeader } from "@/shared/components/PageHeader";
import { getT } from "@/shared/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("notifications.page.title") };
}

// SCR-013 (Document 3): "List, mark all read".
export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const t = await getT();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        icon={BellRing}
        title={t("notifications.page.title")}
        description={
          <>
            {t("notifications.page.description")}{" "}
            <Link href="/settings/notifications" className="text-primary-text underline underline-offset-4 hover:no-underline">
              {t("notifications.page.settingsLink")}
            </Link>
            .
          </>
        }
      />
      <NotificationsList />
    </div>
  );
}
