import Link from "next/link";
import { cookies, headers } from "next/headers";
import { Calendar, Clock, PenSquare, ThumbsUp } from "lucide-react";
import { notFound } from "next/navigation";
import { ApiError } from "@/shared/api/http-client";
import { BreadcrumbTitle } from "@/shared/components/Breadcrumbs";
import { getLocale, getT } from "@/shared/i18n/server";
import { formatDate, formatNumber } from "@/shared/i18n/format";
import { PageHeader } from "@/shared/components/PageHeader";
import { blogsServerApi } from "@/features/blogs/api/blogs.api";
import { CommentSection } from "@/features/blogs/components/CommentSection";
import { LikeButton } from "@/features/blogs/components/LikeButton";
import { ReadingProgressBar } from "@/features/blogs/components/ReadingProgressBar";
import { ShareButtons } from "@/features/blogs/components/ShareButtons";
import { RelatedPosts } from "@/features/blogs/components/RelatedPosts";
import { RelatedIllustrations } from "@/features/blogs/components/RelatedIllustrations";
import { AuthorCard } from "@/features/blogs/components/AuthorCard";
import { Badge } from "@/shared/ui/primitives/Badge";
import { Card } from "@/shared/ui/primitives/Card";
import { CalloutBox } from "@/shared/components/CalloutBox";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { cn } from "@/shared/utils/cn";
import { estimateReadTime } from "@/shared/utils/readTime";

export default async function BlogDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const t = await getT();
  const locale = await getLocale();
  const cookieHeader = (await cookies()).toString();
  const post = await blogsServerApi.getBySlug(slug, cookieHeader).catch((error) => {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  });
  const related = await blogsServerApi.related(post.category.id, post.id, cookieHeader);

  const host = (await headers()).get("host");
  const shareUrl = `${host ? `https://${host}` : ""}/blogs/${post.slug}`;

  return (
    <article className="flex flex-col gap-6">
      <ReadingProgressBar />

      <BreadcrumbTitle title={post.title} />

      <Card variant="glass" className="flex flex-col gap-6 p-6">
        <div className="flex flex-wrap gap-2">
          <Badge variant="glass">{post.category.name}</Badge>
          {post.tags.map((tag) => (
            <Link key={tag.tag} href={`/blogs?tag=${tag.tag}`}>
              <Badge variant="glass">#{tag.tag}</Badge>
            </Link>
          ))}
        </div>

        <PageHeader icon={PenSquare} title={post.title} />

        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span>
            {post.author.firstName} {post.author.lastName}
          </span>
          <span className="flex items-center gap-1">
            <Calendar aria-hidden="true" className="h-4 w-4" />
            <time dateTime={post.postedAt}>{formatDate(post.postedAt, locale)}</time>
          </span>
          <span className="flex items-center gap-1">
            <Clock aria-hidden="true" className="h-4 w-4" />
            {t("blogs.readTime", { minutes: formatNumber(estimateReadTime(post.content), locale) })}
          </span>
          <span className="flex items-center gap-1">
            <ThumbsUp aria-hidden="true" className="h-4 w-4" />
            {t("blogs.likes", { count: formatNumber(post._count.likes, locale) })}
          </span>
        </div>

        {post.coverImageUrl && (
          <img src={post.coverImageUrl} alt="" className="max-h-96 w-full rounded-grove-control object-cover" />
        )}

        <div className="flex items-center gap-3">
          <LikeButton postId={post.id} initialCount={post._count.likes} />
          <ShareButtons title={post.title} url={shareUrl} />
        </div>

        <div className="max-w-[75ch] whitespace-pre-wrap text-base leading-relaxed [overflow-wrap:anywhere]">{post.content}</div>

        <RelatedIllustrations images={post.images} />

        <CalloutBox
          title={t("blogs.deepen.title")}
          description={t("blogs.deepen.body", { topic: post.tags[0]?.tag ?? post.category.name })}
        >
          <Link href={`/resources?categoryId=${post.category.id}`} className={cn(buttonVariants({ variant: "outline" }))}>
            {t("blogs.deepen.topics")}
          </Link>
          <Link href="/forums" className={cn(buttonVariants({ variant: "outline" }))}>
            {t("resources.deepen.discuss")}
          </Link>
        </CalloutBox>

        {post.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">{t("blogs.tags")}:</span>
            {post.tags.map((tag) => (
              <Link key={tag.tag} href={`/blogs?tag=${tag.tag}`}>
                <Badge variant="glass">#{tag.tag}</Badge>
              </Link>
            ))}
          </div>
        )}

        <AuthorCard author={post.author} />

        <CommentSection postId={post.id} initialComments={post.comments} />
      </Card>

      <RelatedPosts posts={related} />
    </article>
  );
}
