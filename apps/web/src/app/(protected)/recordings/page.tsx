import Link from "next/link";
import { cookies } from "next/headers";
import { Video } from "lucide-react";
import { recordingsServerApi, type RecordingSummary } from "@/features/recordings/api/recordings.api";
import type { Paginated } from "@/features/blogs/api/blogs.api";
import { categoriesServerApi } from "@/features/categories/api/categories.api";
import { RecordingCard } from "@/features/recordings/components/RecordingCard";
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
  return { title: (await getT())("recordings.title") };
}

const FILTERS = ["search", "categoryId", "tag"] as const;

export default async function RecordingsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const t = await getT();
  const locale = await getLocale();
  const cookieHeader = (await cookies()).toString();
  const catalog = catalogQuery(await searchParams, FILTERS);

  const [result, categories] = await Promise.all([
    recordingsServerApi.list(cookieHeader, catalog.query).catch(() => null) as Promise<Paginated<RecordingSummary> | null>,
    categoriesServerApi.list(cookieHeader).catch(() => []),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={Video} title={t("recordings.title")} description={t("recordings.description")} />

      <CatalogFilters
        basePath="/recordings"
        searchLabel={t("recordings.search.label")}
        searchPlaceholder={t("recordings.search.placeholder")}
        selects={[{ param: "categoryId", label: t("common.category"), allLabel: t("common.allCategories"), options: categories.map((c) => ({ value: c.id, label: c.name })) }]}
      />

      {result === null ? (
        <ErrorState title={t("recordings.error.title")} description={t("recordings.error.body")} retry={{ label: t("common.tryAgain"), href: `/recordings${catalog.query}` }} />
      ) : result.data.length === 0 ? (
        catalog.filtered ? (
          <EmptyState title={t("recordings.empty.search.title")} description={t("recordings.empty.search.body")} action={{ label: t("common.clearFilters"), href: "/recordings" }} />
        ) : (
          <EmptyState title={t("recordings.empty.title")} description={t("recordings.empty.body")} action={{ label: t("recordings.empty.action"), href: "/contact" }} />
        )
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.data.map((recording) => (
              <RecordingCard key={recording.id} recording={recording} />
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
            prevHref={result.page > 1 ? catalog.hrefForPage("/recordings", result.page - 1) : undefined}
            nextHref={result.page < result.totalPages ? catalog.hrefForPage("/recordings", result.page + 1) : undefined}
          />
        </>
      )}

      {!(result !== null && result.data.length === 0 && !catalog.filtered) && (
      <CalloutBox headingLevel="h2" title={t("recordings.host.title")} description={t("recordings.host.body")}>
          <Link href="/contact" className={buttonVariants({ variant: "outline" })}>
            {t("recordings.host.action")}
          </Link>
        </CalloutBox>
      )}
    </div>
  );
}
