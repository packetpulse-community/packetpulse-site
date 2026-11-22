import { cookies } from "next/headers";
import { adminServerApi } from "@/features/admin/api/admin.api";
import { SystemStatusPanel } from "@/features/admin/components/SystemStatusPanel";
import { Activity } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

export default async function AdminSystemStatusPage() {
  const cookieHeader = (await cookies()).toString();
  const status = await adminServerApi.status(cookieHeader);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={Activity} title="System Status" description={<>Live diagnostics for the API server and database.</>} />
      <SystemStatusPanel initialStatus={status} />
    </div>
  );
}
