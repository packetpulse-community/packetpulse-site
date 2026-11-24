import { createTranslator, type Translator } from "@/shared/i18n/translate";

// Shared by the bell, the toast and the notifications page: one sentence per notification, and where it leads.
// Pass the member's translator (`useT()`); without one the sentence is English (tests, non-React callers).
// Document 2 section 8: "No sensitive data in previews". Only titles of the member's own threads, posts and
// quizzes and a moderator's stated reason are used, never an email address, token or personal detail.
const english = createTranslator("en");

export function describeNotification(type: string, payload: Record<string, unknown>, t: Translator = english): string {
  switch (type) {
    case "forum_reply":
      return t("notifications.item.forum_reply", { title: String(payload.threadTitle ?? t("notifications.item.yourThread")) });
    case "forum_answer_accepted":
      return t("notifications.item.forum_answer_accepted", { title: String(payload.threadTitle ?? t("notifications.item.aThread")) });
    case "forum_post_removed":
      return payload.reason ? t("notifications.item.forum_post_removed_reason", { reason: String(payload.reason) }) : t("notifications.item.forum_post_removed");
    case "blog_comment":
      return t("notifications.item.blog_comment", { title: String(payload.blogPostTitle ?? t("notifications.item.yourPost")) });
    case "approval":
      return payload.approved ? t("notifications.item.approval_granted") : t("notifications.item.approval_revoked");
    case "role_change":
      return t("notifications.item.role_change");
    case "certificate_issued":
      return t("notifications.item.certificate_issued", { title: String(payload.quizTitle ?? t("notifications.item.aQuiz")) });
    case "security_alert":
      return t("notifications.item.security_alert");
    default:
      return t("notifications.item.default");
  }
}

// Only routes that exist today; undefined = the notification has no page to open.
export function notificationHref(type: string, payload: Record<string, unknown>): string | undefined {
  if ((type === "forum_reply" || type === "forum_answer_accepted" || type === "forum_post_removed") && typeof payload.threadId === "string") return `/forums/${payload.threadId}`;
  if (type === "certificate_issued") return "/certificates";
  return undefined;
}
