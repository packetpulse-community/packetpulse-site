import { cookies } from "next/headers";
import { adminServerApi } from "@/features/admin/api/admin.api";
import { SettingsForm } from "@/features/admin/components/SettingsForm";
import { Settings } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

export default async function AdminSettingsPage() {
  const cookieHeader = (await cookies()).toString();
  const settings = await adminServerApi.settings(cookieHeader);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={Settings} title="Application Settings" />
      <SettingsForm settings={settings} />
    </div>
  );
}
