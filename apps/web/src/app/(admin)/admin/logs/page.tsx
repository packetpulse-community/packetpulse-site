import { ScrollRegion } from "@/shared/ui/primitives/ScrollRegion";
import { cookies } from "next/headers";
import { adminServerApi } from "@/features/admin/api/admin.api";
import { LogsFilters } from "@/features/admin/components/LogsFilters";
import { Pagination } from "@/shared/components/Pagination";
import { Badge } from "@/shared/ui/primitives/Badge";
import { Card } from "@/shared/ui/primitives/Card";
import { EmptyState } from "@/shared/ui/primitives/EmptyState";
import { ScrollText } from "lucide-react";
import { PageHeader } from "@/shared/components/PageHeader";

const LEVEL_VARIANT = {
  error: "danger",
  warn: "warning",
  info: "default",
  debug: "outline",
} as const;

interface AdminLogsPageProps {
  searchParams: Promise<{ search?: string; level?: string; page?: string }>;
}

export default async function AdminLogsPage({ searchParams }: AdminLogsPageProps) {
  const params = await searchParams;
  const cookieHeader = (await cookies()).toString();

  const { data: logs, page, totalPages } = await adminServerApi.logs(cookieHeader, {
    search: params.search,
    level: params.level,
    page: params.page ? Number(params.page) : undefined,
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={ScrollText} title="Logs Viewer" description={<>Client-side errors and events reported from the browser.</>} />

      <LogsFilters />

      <div className="flex flex-col gap-2">
        {logs.map((log) => (
          <Card key={log.id} variant="glass" className="flex flex-col gap-1 p-3">
            <div className="flex items-center gap-2">
              <Badge variant={LEVEL_VARIANT[log.level]}>{log.level}</Badge>
              {log.context && <span className="text-xs text-muted-foreground">{log.context}</span>}
              <span className="ml-auto text-xs text-muted-foreground">{new Date(log.createdAt).toLocaleString()}</span>
            </div>
            <p className="text-sm">{log.message}</p>
            {log.data ? <ScrollRegion as="pre" label="Log data (scrolls sideways)" className="text-xs text-muted-foreground">{JSON.stringify(log.data)}</ScrollRegion> : null}
          </Card>
        ))}
        {logs.length === 0 && (
          <EmptyState
            title="No logs recorded yet"
            description="Application events appear here as they happen."
            action={{ label: "Back to the dashboard", href: "/admin" }}
          />
        )}
      </div>

      <Pagination page={page} totalPages={totalPages} basePath="/admin/logs" />
    </div>
  );
}
