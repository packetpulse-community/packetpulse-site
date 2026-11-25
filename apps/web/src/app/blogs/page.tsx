import Link from "next/link";
import { cookies } from "next/headers";
import { PenSquare } from "lucide-react";
import { blogsServerApi, type BlogPostSummary, type Paginated } from "@/features/blogs/api/blogs.api";
import { categoriesServerApi } from "@/features/categories/api/categories.api";
import { PostCard } from "@/features/blogs/components/PostCard";
import { FeaturedPosts } from "@/features/blogs/components/FeaturedPosts";
import { getLocale, getT } from "@/shared/i18n/server";
import { formatNumber } from "@/shared/i18n/format";
import { PageHeader } from "@/shared/components/PageHeader";
import { CalloutBox } from "@/shared/components/CalloutBox";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { EmptyState } from "@/shared/ui/primitives/EmptyState";
import { ErrorState } from "@/shared/ui/primitives/ErrorState";
import { CatalogFilters } from "@/shared/ui/lists/CatalogFilters";
import { catalogQuery } from "@/shared/ui/lists/catalog";
import { PageLinks } from "@/shared/ui/lists/PageLinks";

export async function generateMetadata() {
  return { title: (await getT())("blogs.title") };
}

const FILTERS = ["search", "categoryId", "tag"] as const;

export default async function BlogsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const t = await getT();
  const locale = await getLocale();
  const params = await searchParams;
  const cookieHeader = (await cookies()).toString();
  const catalog = catalogQuery(params, FILTERS);
  const showFeatured = !catalog.filtered && !params.page;

  const [result, featured, categories] = await Promise.all([
    blogsServerApi.list(cookieHeader, catalog.query).catch(() => null) as Promise<Paginated<BlogPostSummary> | null>,
    showFeatured ? blogsServerApi.featured(cookieHeader).catch(() => []) : Promise.resolve([]),
    categoriesServerApi.list(cookieHeader).catch(() => []),
  ]);
  const tags = result ? Array.from(new Set(result.data.flatMap((p) => p.tags.map((tag) => tag.tag)))) : [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={PenSquare} title={t("blogs.title")} description={t("blogs.description")} />

      {showFeatured && <FeaturedPosts posts={featured} />}

      <CatalogFilters
        basePath="/blogs"
        searchLabel={t("blogs.search.label")}
        searchPlaceholder={t("blogs.search.placeholder")}
        selects={[{ param: "categoryId", label: t("common.category"), allLabel: t("common.allCategories"), options: categories.map((c) => ({ value: c.id, label: c.name })) }]}
        tags={tags}
        tagLabel={t("blogs.tags")}
      />

      {result === null ? (
        <ErrorState title={t("blogs.error.title")} description={t("blogs.error.body")} retry={{ label: t("common.tryAgain"), href: `/blogs${catalog.query}` }} />
      ) : result.data.length === 0 ? (
        catalog.filtered ? (
          <EmptyState title={t("blogs.empty.search.title")} description={t("blogs.empty.search.body")} action={{ label: t("common.clearFilters"), href: "/blogs" }} />
        ) : (
          <EmptyState title={t("blogs.empty.title")} description={t("blogs.empty.body")} action={{ label: t("blogs.empty.action"), href: "/contact" }} />
        )
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.data.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
          <PageLinks
            navLabel={t("common.pagination")}
            summary={t("common.showing", {
              from: formatNumber((result.page - 1) * result.limit + 1, locale),
              to: formatNumber((result.page - 1) * result.limit + result.data.length, locale),
              total: formatNumber(result.total, locale),
            })}
            prevLabel={t("common.previous")}
            nextLabel={t("common.next")}
            prevHref={result.page > 1 ? catalog.hrefForPage("/blogs", result.page - 1) : undefined}
            nextHref={result.page < result.totalPages ? catalog.hrefForPage("/blogs", result.page + 1) : undefined}
          />
        </>
      )}

      {!(result !== null && result.data.length === 0 && !catalog.filtered) && (
      <CalloutBox headingLevel="h2" title={t("blogs.share.title")} description={t("blogs.share.body")}>
          <Link href="/contact" className={buttonVariants({ variant: "outline" })}>
            {t("blogs.share.action")}
          </Link>
        </CalloutBox>
      )}
    </div>
  );
}
