import { cookies } from "next/headers";
import Link from "next/link";
import { forumsServerApi } from "@/features/forums/api/forums.api";
import { AdminForumsTable } from "@/features/admin/components/AdminForumsTable";
import { AdminSearchBar } from "@/features/admin/components/AdminSearchBar";
import { Pagination } from "@/shared/components/Pagination";
import { MessageSquare } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

interface AdminForumsPageProps {
  searchParams: Promise<{ search?: string; page?: string }>;
}

export default async function AdminForumsPage({ searchParams }: AdminForumsPageProps) {
  const params = await searchParams;
  const cookieHeader = (await cookies()).toString();

  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.page) query.set("page", params.page);
  query.set("limit", "50");
  const queryString = `?${query.toString()}`;

  const { data: threads, page, totalPages } = await forumsServerApi.listThreads(cookieHeader, queryString);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={MessageSquare} title="Forums" description={
          <>
            Manage all forum threads — pin, lock, edit, or remove. Each action needs a reason.{" "}
            <Link href="/admin/forums/reports" className="underline">
              Reported posts
            </Link>{" "}
            ·{" "}
            <Link href="/forums/guidelines" className="underline">
              Community guidelines
            </Link>
          </>
        }
      />

      <AdminSearchBar basePath="/admin/forums" placeholder="Search threads…" />

      <AdminForumsTable threads={threads} />

      <Pagination page={page} totalPages={totalPages} basePath="/admin/forums" />
    </div>
  );
}
