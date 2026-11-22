import { cookies } from "next/headers";
import { categoriesServerApi } from "@/features/categories/api/categories.api";
import { CategoriesTable } from "@/features/categories/components/CategoriesTable";
import { Tag } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

export default async function AdminCategoriesPage() {
  const cookieHeader = (await cookies()).toString();
  const categories = await categoriesServerApi.list(cookieHeader);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={Tag} title="Categories" description={<>Shared across blogs, resources, recordings, quizzes, and forum threads — reorder, rename, or add new ones.</>} />

      <CategoriesTable categories={categories} />
    </div>
  );
}
