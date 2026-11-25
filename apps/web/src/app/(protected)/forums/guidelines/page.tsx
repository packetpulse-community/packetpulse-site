import { cookies } from "next/headers";
import { ScrollText } from "lucide-react";
import { forumsServerApi, type ForumGuidelinesView } from "@/features/forums/api/forums.api";
import { GuidelinesActions } from "@/features/forums/components/GuidelinesActions";
import { getLocale, getT } from "@/shared/i18n/server";
import { formatDate } from "@/shared/i18n/format";
import { PageHeader } from "@/shared/components/PageHeader";
import { ErrorState } from "@/shared/ui/primitives/ErrorState";

export async function generateMetadata() {
  return { title: (await getT())("forums.guidelines.title") };
}

// SCR-046 (PRD-054): the rules, the steps a moderator takes and the appeals route. Linked from every post form.
// The guideline text itself is the published legal-style policy, so it stays in the language it was written
// in (English) until counsel approves a translation; the page around it is translated.
export default async function GuidelinesPage() {
  const t = await getT();
  const locale = await getLocale();
  const cookieHeader = (await cookies()).toString();
  let guidelines: ForumGuidelinesView | null;
  try {
    guidelines = await forumsServerApi.guidelines(cookieHeader);
  } catch {
    guidelines = null;
  }
  const status = guidelines ? await forumsServerApi.guidelinesStatus(cookieHeader).catch(() => null) : null;
  const paragraphs = guidelines ? guidelines.body.split(/\n+/).filter(Boolean) : [];

  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-4">
      <PageHeader icon={ScrollText} title={t("forums.guidelines.title")} />
      {guidelines === null ? (
        <ErrorState
          title={t("forums.guidelines.error.title")}
          description={t("forums.guidelines.error.body")}
          retry={{ label: t("common.tryAgain"), href: "/forums/guidelines" }}
        />
      ) : (
        <>
          <p className="text-small text-text-secondary">
            {t("forums.guidelines.version", { version: guidelines.version, date: formatDate(guidelines.publishedAt, locale) })}
          </p>
          <p className="text-small text-text-secondary">{t("forums.guidelines.englishOnly")}</p>
          <div lang="en" className="flex max-w-[75ch] flex-col gap-3 text-body leading-relaxed">
            {paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
          <p className="rounded-grove-card border border-border bg-surface p-3 text-small">{t("forums.guidelines.never")}</p>
          <GuidelinesActions status={status} />
        </>
      )}
    </article>
  );
}
