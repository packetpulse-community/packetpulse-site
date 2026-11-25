import { cookies } from "next/headers";
import { MessageSquarePlus } from "lucide-react";
import { forumsServerApi, type ForumCategory } from "@/features/forums/api/forums.api";
import { NewThreadForm } from "@/features/forums/components/NewThreadForm";
import { getT } from "@/shared/i18n/server";
import { PageHeader } from "@/shared/components/PageHeader";
import { ErrorState } from "@/shared/ui/primitives/ErrorState";

export async function generateMetadata() {
  return { title: (await getT())("forums.new.title") };
}

// The ask-a-question form on its own page (a long task; Document 3 section 3: "dialogs become full screens for
// long tasks"). Keeping it off the list leaves the list with one primary action (DES-008).
export default async function NewThreadPage() {
  const t = await getT();
  const cookieHeader = (await cookies()).toString();
  let categories: ForumCategory[] | null;
  try {
    categories = await forumsServerApi.categories(cookieHeader);
  } catch {
    categories = null;
  }
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader icon={MessageSquarePlus} title={t("forums.new.title")} description={t("forums.new.description")} />
      {categories === null ? (
        <ErrorState title={t("forums.new.error.title")} description={t("forums.new.error.body")} retry={{ label: t("common.tryAgain"), href: "/forums/new" }} />
      ) : (
        <NewThreadForm categories={categories} />
      )}
    </div>
  );
}
