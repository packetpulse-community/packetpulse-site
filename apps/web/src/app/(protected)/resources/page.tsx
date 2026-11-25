import Link from "next/link";
import { cookies } from "next/headers";
import { BookOpen } from "lucide-react";
import { resourcesServerApi, type ResourceSummary } from "@/features/resources/api/resources.api";
import type { Paginated } from "@/features/blogs/api/blogs.api";
import { categoriesServerApi } from "@/features/categories/api/categories.api";
import { ResourceCard } from "@/features/resources/components/ResourceCard";
import { RESOURCE_TYPES } from "@/features/resources/lib/resource-types";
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
  return { title: (await getT())("resources.title") };
}

const FILTERS = ["search", "categoryId", "resourceType", "tag"] as const;

// Learning module list (Document 2 section 10 "Tables and lists", section 12 "zero results" and "slow connection"):
// search and filters in the URL, removable chips with Clear all, a stated total, error with a retry that keeps the filters.
export default async function ResourcesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const t = await getT();
  const locale = await getLocale();
  const cookieHeader = (await cookies()).toString();
  const catalog = catalogQuery(await searchParams, FILTERS);

  const [result, categories] = await Promise.all([
    resourcesServerApi.list(cookieHeader, catalog.query).catch(() => null) as Promise<Paginated<ResourceSummary> | null>,
    categoriesServerApi.list(cookieHeader).catch(() => []),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={BookOpen} title={t("resources.title")} description={t("resources.description")} />

      <CatalogFilters
        basePath="/resources"
        searchLabel={t("resources.search.label")}
        searchPlaceholder={t("resources.search.placeholder")}
        selects={[
          { param: "resourceType", label: t("resources.filter.type"), allLabel: t("resources.filter.allTypes"), options: RESOURCE_TYPES.map((v) => ({ value: v, label: t(`resources.type.${v}`) })) },
          { param: "categoryId", label: t("common.category"), allLabel: t("common.allCategories"), options: categories.map((c) => ({ value: c.id, label: c.name })) },
        ]}
      />

      {result === null ? (
        <ErrorState title={t("resources.error.title")} description={t("resources.error.body")} retry={{ label: t("common.tryAgain"), href: `/resources${catalog.query}` }} />
      ) : result.data.length === 0 ? (
        catalog.filtered ? (
          <EmptyState title={t("resources.empty.search.title")} description={t("resources.empty.search.body")} action={{ label: t("common.clearFilters"), href: "/resources" }} />
        ) : (
          <EmptyState title={t("resources.empty.title")} description={t("resources.empty.body")} action={{ label: t("resources.empty.action"), href: "/contact" }} />
        )
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.data.map((resource) => (
              <ResourceCard key={resource.id} resource={resource} />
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
            prevHref={result.page > 1 ? catalog.hrefForPage("/resources", result.page - 1) : undefined}
            nextHref={result.page < result.totalPages ? catalog.hrefForPage("/resources", result.page + 1) : undefined}
          />
        </>
      )}

      {!(result !== null && result.data.length === 0 && !catalog.filtered) && (
      <CalloutBox headingLevel="h2" title={t("resources.share.title")} description={t("resources.share.body")}>
          <Link href="/contact" className={buttonVariants({ variant: "outline" })}>
            {t("resources.share.action")}
          </Link>
        </CalloutBox>
      )}
    </div>
  );
}
