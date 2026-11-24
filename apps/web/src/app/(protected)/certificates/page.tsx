import { cookies } from "next/headers";
import { Award } from "lucide-react";
import { quizzesServerApi } from "@/features/quizzes/api/quizzes.api";
import { CopyVerifyLinkButton } from "@/features/quizzes/components/CopyVerifyLinkButton";
import { getLocale, getT } from "@/shared/i18n/server";
import { formatDate } from "@/shared/i18n/format";
import { PageHeader } from "@/shared/components/PageHeader";
import { CardFrame, CardHeading, CardMeta } from "@/shared/ui/cards/CardFrame";
import { Badge } from "@/shared/ui/primitives/Badge";
import { StatusChip } from "@/shared/ui/primitives/StatusChip";
import { EmptyState } from "@/shared/ui/primitives/EmptyState";
import { ErrorState } from "@/shared/ui/primitives/ErrorState";

export async function generateMetadata() {
  return { title: (await getT())("certificates.title") };
}

// Learning module: the member's certificates (Document 2 section 8 badge and achievement card: label, glyph, detail
// with who decided, date and expiry). Expiry is shown as a status chip with text and a glyph, never colour alone.
export default async function CertificatesPage() {
  const t = await getT();
  const locale = await getLocale();
  const cookieHeader = (await cookies()).toString();
  const certificates = await quizzesServerApi.myCertificates(cookieHeader).catch(() => null);
  const now = Date.now();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={Award} title={t("certificates.title")} description={t("certificates.description")} />
      {certificates === null ? (
        <ErrorState title={t("certificates.error.title")} description={t("certificates.error.body")} retry={{ label: t("common.tryAgain"), href: "/certificates" }} />
      ) : certificates.length === 0 ? (
        <EmptyState title={t("certificates.empty.title")} description={t("certificates.empty.body")} action={{ label: t("certificates.empty.action"), href: "/quizzes" }} />
      ) : (
        <ul className="flex flex-col gap-3">
          {certificates.map((cert) => {
            const expired = cert.expiresAt ? new Date(cert.expiresAt).getTime() <= now : false;
            return (
              <CardFrame as="li" key={cert.id} className="sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-col gap-1">
                  <CardHeading as="h2">{cert.quiz.title}</CardHeading>
                  <CardMeta className="font-mono text-xs [overflow-wrap:anywhere]">{cert.certificateNumber}</CardMeta>
                  <CardMeta>
                    {t("certificates.issued", { date: formatDate(cert.issuedAt, locale) })}
                    {cert.expiresAt && ` · ${t(expired ? "certificates.expired" : "certificates.validUntil", { date: formatDate(cert.expiresAt, locale) })}`}
                  </CardMeta>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {cert.expiresAt && <StatusChip tone={expired ? "danger" : "success"}>{expired ? t("certificates.status.expired") : t("certificates.status.valid")}</StatusChip>}
                  <Badge variant="glass">{cert.quiz.category.name}</Badge>
                  <CopyVerifyLinkButton certificateNumber={cert.certificateNumber} />
                </div>
              </CardFrame>
            );
          })}
        </ul>
      )}
    </div>
  );
}
