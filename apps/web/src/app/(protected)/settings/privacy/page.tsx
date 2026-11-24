import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getCurrentUser } from "@/shared/auth/session";
import { ProfileVisibilityForm } from "@/features/privacy/components/ProfileVisibilityForm";
import { ConsentCentre } from "@/features/privacy/components/ConsentCentre";
import { PageHeader } from "@/shared/components/PageHeader";
import { getT } from "@/shared/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("privacy.page.title") };
}

// SCR-012 (privacy) and SCR-038 (consent): who sees your profile, your consents and their history.
export default async function PrivacySettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const t = await getT();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader icon={ShieldCheck} title={t("privacy.page.title")} description={t("privacy.page.description")} />
      <ProfileVisibilityForm />
      <ConsentCentre />
    </div>
  );
}
