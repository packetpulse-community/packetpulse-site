import { AdminDataRequests } from "@/features/data-rights/components/AdminDataRequests";
import { FileText } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

export const metadata = { title: "Data requests" };

export default function AdminDataRequestsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={FileText} title="Data requests" description={<>Members&apos; export and deletion requests and what was recorded for each. This page is read-only: export files cannot be opened here.</>} />
      <AdminDataRequests />
    </div>
  );
}
