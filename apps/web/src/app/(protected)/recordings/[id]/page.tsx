import Link from "next/link";
import { cookies } from "next/headers";
import { Eye, User, Video } from "lucide-react";
import { notFound } from "next/navigation";
import { ApiError } from "@/shared/api/http-client";
import { BreadcrumbTitle } from "@/shared/components/Breadcrumbs";
import { getLocale, getT } from "@/shared/i18n/server";
import { formatCompact, formatNumber } from "@/shared/i18n/format";
import { recordingsServerApi } from "@/features/recordings/api/recordings.api";
import { RecordingActions } from "@/features/recordings/components/RecordingActions";
import { VideoPlayer } from "@/features/recordings/components/VideoPlayer";
import { RelatedRecordings } from "@/features/recordings/components/RelatedRecordings";
import { Badge } from "@/shared/ui/primitives/Badge";
import { Card } from "@/shared/ui/primitives/Card";
import { CalloutBox } from "@/shared/components/CalloutBox";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { cn } from "@/shared/utils/cn";
import { PageHeader } from "@/shared/components/PageHeader";

export default async function RecordingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getT();
  const locale = await getLocale();
  const cookieHeader = (await cookies()).toString();
  const recording = await recordingsServerApi.getById(id, cookieHeader).catch((error) => {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error; // the section error screen offers Try again
  });
  const related = await recordingsServerApi.related(recording.category.id, recording.id, cookieHeader);

  return (
    <article className="flex flex-col gap-6">
      <BreadcrumbTitle title={recording.title} />

      <Card variant="glass" className="flex flex-col gap-6 p-6">
        <div className="flex flex-wrap gap-2">
          <Badge variant="glass">{recording.category.name}</Badge>
          {recording.premium && <Badge variant="glass">{t("resources.premium")}</Badge>}
        </div>

        <PageHeader icon={Video} title={recording.title} />

        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <User aria-hidden="true" className="h-4 w-4" />
            {recording.instructor.firstName} {recording.instructor.lastName}
          </span>
          <span className="flex items-center gap-1">
            <Eye aria-hidden="true" className="h-4 w-4" />
            <span title={formatNumber(recording.views, locale)}>{t("recordings.viewsCount", { count: formatCompact(recording.views, locale) })}</span>
          </span>
          <RecordingActions recordingId={recording.id} initialLikes={recording._count.likes} />
        </div>

        <VideoPlayer src={recording.recordingUrl} poster={recording.thumbnailUrl ?? undefined} />

        <p className="max-w-[75ch] whitespace-pre-wrap text-base leading-relaxed [overflow-wrap:anywhere]">{recording.description}</p>

        <div className="flex flex-wrap gap-2">
          {recording.tags.map((tag) => (
            <Badge key={tag.tag} variant="glass">
              #{tag.tag}
            </Badge>
          ))}
        </div>

        <CalloutBox
          title={t("recordings.deepen.title")}
          description={t("recordings.deepen.body", { topic: recording.category.name })}
        >
          <Link href={`/resources?categoryId=${recording.category.id}`} className={cn(buttonVariants({ variant: "outline" }))}>
            {t("recordings.deepen.resources")}
          </Link>
          <Link href="/forums" className={cn(buttonVariants({ variant: "outline" }))}>
            {t("resources.deepen.discuss")}
          </Link>
        </CalloutBox>
      </Card>

      <RelatedRecordings recordings={related} />
    </article>
  );
}
