import { redirect } from "next/navigation";
import { BellRing } from "lucide-react";
import { getCurrentUser } from "@/shared/auth/session";
import { NotificationPreferencesForm } from "@/features/notifications/components/NotificationPreferencesForm";
import { PageHeader } from "@/shared/components/PageHeader";
import { getT } from "@/shared/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("notifications.prefs.title") };
}

// SCR-037 (Document 3): notification preferences.
export default async function NotificationSettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const t = await getT();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader icon={BellRing} title={t("notifications.prefs.title")} description={t("notifications.prefs.description")} />
      <NotificationPreferencesForm />
    </div>
  );
}
