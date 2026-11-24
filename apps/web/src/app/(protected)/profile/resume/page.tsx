import { redirect } from "next/navigation";
import { FileText } from "lucide-react";
import { getCurrentUser } from "@/shared/auth/session";
import { PageHeader } from "@/shared/components/PageHeader";
import { getT } from "@/shared/i18n/server";
import { ResumeCentre } from "@/features/resumes/components/ResumeCentre";

export async function generateMetadata() {
  return { title: (await getT())("profile.resumePage.title") };
}

// SCR-012 resume review (TASK-024): upload, see the state, review the suggestions, replace or delete.
export default async function ResumePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const t = await getT();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader icon={FileText} title={t("profile.resumePage.title")} description={t("profile.resumePage.description")} />
      <ResumeCentre />
    </div>
  );
}
