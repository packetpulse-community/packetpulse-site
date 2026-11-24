import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { getCurrentUser } from "@/shared/auth/session";
import { memberDashboardServerApi } from "@/features/dashboard/api/dashboard.api";
import { DashboardView } from "@/features/dashboard/components/DashboardView";

export const metadata = { title: "Dashboard" };

// Each part is read on its own: a failed call becomes null and that part of the page shows an error with a
// retry, while the rest keeps working (DES-001). unstable_rethrow lets a maintenance or deactivation redirect through.
async function part<T>(read: Promise<T>): Promise<T | null> {
  try {
    return await read;
  } catch (err) {
    unstable_rethrow(err);
    return null;
  }
}

export default async function DashboardPage() {
  const cookieHeader = (await cookies()).toString();
  const user = await getCurrentUser();
  const [summary, certificates, reputation, activity, notifications] = await Promise.all([
    part(memberDashboardServerApi.summary(cookieHeader)),
    part(memberDashboardServerApi.certificates(cookieHeader)),
    user ? part(memberDashboardServerApi.reputation(user.id, cookieHeader)) : Promise.resolve(null),
    part(memberDashboardServerApi.forumActivity(cookieHeader)),
    part(memberDashboardServerApi.notifications(cookieHeader)),
  ]);

  return (
    <DashboardView
      firstName={user?.firstName ?? "there"}
      isApproved={user?.isApproved ?? true}
      summary={summary}
      certificateCount={certificates ? certificates.length : null}
      reputation={reputation}
      activity={activity}
      notifications={notifications}
    />
  );
}
