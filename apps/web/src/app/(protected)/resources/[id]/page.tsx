import Link from "next/link";
import { cookies } from "next/headers";
import { Download, Eye, User, BookOpen } from "lucide-react";
import { notFound } from "next/navigation";
import { ApiError } from "@/shared/api/http-client";
import { BreadcrumbTitle } from "@/shared/components/Breadcrumbs";
import { getLocale, getT } from "@/shared/i18n/server";
import { formatCompact, formatNumber } from "@/shared/i18n/format";
import { resourcesServerApi } from "@/features/resources/api/resources.api";
import { ResourceLikeButton } from "@/features/resources/components/LikeButton";
import { DownloadButton } from "@/features/resources/components/DownloadButton";
import { ResourcePreviewModal } from "@/features/resources/components/ResourcePreviewModal";
import { RelatedResources } from "@/features/resources/components/RelatedResources";
import { Badge } from "@/shared/ui/primitives/Badge";
import { Card } from "@/shared/ui/primitives/Card";
import { CalloutBox } from "@/shared/components/CalloutBox";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { cn } from "@/shared/utils/cn";
import { PageHeader } from "@/shared/components/PageHeader";

export default async function ResourceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getT();
  const locale = await getLocale();
  const cookieHeader = (await cookies()).toString();
  const resource = await resourcesServerApi.getById(id, cookieHeader).catch((error) => {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error; // the section error screen offers Try again
  });
  const related = await resourcesServerApi.related(resource.category.id, resource.id, cookieHeader);

  return (
    <article className="flex flex-col gap-6">
      <BreadcrumbTitle title={resource.title} />

      <Card variant="glass" className="flex flex-col gap-6 p-6">
        <div className="flex flex-wrap gap-2">
          <Badge variant="glass">{t.dynamic(`resources.type.${resource.resourceType}`, resource.resourceType)}</Badge>
          <Badge variant="glass">{resource.category.name}</Badge>
          {resource.premium && <Badge variant="glass">{t("resources.premium")}</Badge>}
        </div>

        <PageHeader icon={BookOpen} title={resource.title} />

        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <User aria-hidden="true" className="h-4 w-4" />
            {resource.user.firstName} {resource.user.lastName}
          </span>
          <span className="flex items-center gap-1">
            <Eye aria-hidden="true" className="h-4 w-4" />
            <span title={formatNumber(resource.views, locale)}>{t("resources.views", { count: formatCompact(resource.views, locale) })}</span>
          </span>
          <span className="flex items-center gap-1">
            <Download aria-hidden="true" className="h-4 w-4" />
            <span title={formatNumber(resource.downloads, locale)}>{t("resources.downloadsCount", { count: formatCompact(resource.downloads, locale) })}</span>
          </span>
          <ResourceLikeButton resourceId={resource.id} initialCount={resource._count.likes} />
        </div>

        {resource.thumbnailUrl && (
          <img src={resource.thumbnailUrl} alt="" className="max-h-96 w-full rounded-grove-control object-cover" />
        )}

        <p className="max-w-[75ch] whitespace-pre-wrap text-base leading-relaxed [overflow-wrap:anywhere]">{resource.description}</p>

        <div className="flex flex-wrap gap-2">
          {resource.tags.map((tag) => (
            <Badge key={tag.tag} variant="glass">
              #{tag.tag}
            </Badge>
          ))}
        </div>

        <div className="flex items-center gap-3">
          {(resource.fileUrl || resource.externalLink) && (
            <DownloadButton
              resourceId={resource.id}
              href={resource.fileUrl ?? resource.externalLink ?? "#"}
              label={resource.downloadable ? t("resources.download") : t("resources.view")}
            />
          )}
          <ResourcePreviewModal title={resource.title} resourceType={resource.resourceType} fileUrl={resource.fileUrl} />
        </div>

        <CalloutBox
          title={t("resources.deepen.title")}
          description={t("resources.deepen.body", { topic: resource.category.name })}
        >
          <Link href={`/blogs?categoryId=${resource.category.id}`} className={cn(buttonVariants({ variant: "outline" }))}>
            {t("resources.deepen.articles")}
          </Link>
          <Link href="/forums" className={cn(buttonVariants({ variant: "outline" }))}>
            {t("resources.deepen.discuss")}
          </Link>
        </CalloutBox>
      </Card>

      <RelatedResources resources={related} />
    </article>
  );
}
