import type { ForumMyActivity, ForumReputation, NotificationListResponse, ProfileSummary } from "@packetpulse/types";
import { apiFetch } from "@/shared/api/http-client";
import { normalizeNotificationList, type Notification } from "@/features/notifications/api/notifications.api";

// What the member dashboard reads, one call each, so one failure leaves the rest of the page working.
// The 1.x site-wide totals (GET /dashboard/stats) are no longer shown to members: SCR-004 is the loop tracker,
// next step, completeness and getting-started list. The admin overview has the totals.
export const memberDashboardServerApi = {
  summary: (cookieHeader: string) => apiFetch<ProfileSummary>("/onboarding/summary", { cookieHeader }),
  certificates: (cookieHeader: string) => apiFetch<{ id: string }[]>("/quizzes/certificates/mine", { cookieHeader }),
  reputation: (userId: string, cookieHeader: string) => apiFetch<ForumReputation>(`/forums/reputation/${userId}`, { cookieHeader }),
  forumActivity: (cookieHeader: string) => apiFetch<ForumMyActivity>("/forums/me/activity", { cookieHeader }),
  notifications: async (cookieHeader: string): Promise<NotificationListResponse> =>
    normalizeNotificationList(await apiFetch<NotificationListResponse | Notification[]>("/notifications?page=1&pageSize=5", { cookieHeader })),
};
