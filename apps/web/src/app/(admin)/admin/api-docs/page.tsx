import { ApiDocsExplorer } from "@/features/admin/components/ApiDocsExplorer";
import { Terminal } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

export default function AdminApiDocsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={Terminal} title="API Docs" description={<>Browse endpoints and send real requests against the live API.</>} />
      <ApiDocsExplorer />
    </div>
  );
}
