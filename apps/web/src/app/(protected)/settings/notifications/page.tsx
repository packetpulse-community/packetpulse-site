import { redirect } from "next/navigation";
import { getCurrentUser } from "@/shared/auth/session";
import { NotificationPreferencesForm } from "@/features/notifications/components/NotificationPreferencesForm";
import { BellRing } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

export const metadata = { title: "Notification settings" };

// SCR-037
export default async function NotificationSettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader icon={BellRing} title="Notification settings" description={<>Choose how PacketPulse reaches you. Everything always appears in the app.</>} />
      <NotificationPreferencesForm />
    </div>
  );
}
