import { Skeleton, SkeletonCard, SkeletonScreen } from "@/shared/ui/primitives/Skeleton";

// Matches the dashboard's layout (header, next step, seven loop cards, two summary cards) so nothing jumps.
export default function DashboardLoading() {
  return (
    <SkeletonScreen label="Loading your dashboard" className="flex flex-col gap-8">
      <div className="flex items-start gap-4">
        <Skeleton className="h-12 w-12 shrink-0" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-9 w-72 max-w-full" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
      </div>
      <SkeletonCard className="h-40" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 7 }, (_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </SkeletonScreen>
  );
}
