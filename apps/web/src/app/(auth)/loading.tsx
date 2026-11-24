import { Skeleton, SkeletonScreen } from "@/shared/ui/primitives/Skeleton";
import { getT } from "@/shared/i18n/server";

// Sits inside the auth layout (logo and column already shown): a header and form-shaped placeholder.
export default async function AuthLoading() {
  const t = await getT();
  return (
    <SkeletonScreen label={t("auth.loading")} className="flex flex-col gap-6">
      <div className="flex items-start gap-4">
        <Skeleton className="h-12 w-12 shrink-0" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-64 max-w-full" />
        </div>
      </div>
      <div className="flex flex-col gap-5 rounded-grove-card border border-border bg-surface p-5">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-10 w-full" />
        </div>
        <Skeleton className="ml-auto h-10 w-32" />
      </div>
    </SkeletonScreen>
  );
}
