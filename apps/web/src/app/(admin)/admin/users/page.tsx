import { AdminUsersTable } from "@/features/admin/components/AdminUsersTable";
import { Users } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ approved?: string }>;
}) {
  const { approved } = await searchParams;
  const initialApproved = approved === undefined ? undefined : approved === "true";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={Users} title="Users" />
      <AdminUsersTable initialApproved={initialApproved} />
    </div>
  );
}
