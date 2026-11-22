"use client";

import { useAuth } from "@/shared/auth/AuthProvider";
import { ADMIN, SUPER_ADMIN } from "@/shared/auth/permissions";
import { useT } from "@/shared/i18n/I18nProvider";
import { cn } from "@/shared/utils/cn";

export type WorkspaceKind = "member" | "moderator" | "admin";

/** Which workspace a person is working in, from their most senior role (Document 2 section 7 header). */
export function workspaceKind(roles: readonly string[] | undefined): WorkspaceKind {
  if (roles?.includes(SUPER_ADMIN) || roles?.includes(ADMIN)) return "admin";
  if (roles?.includes("moderator")) return "moderator";
  return "member";
}

/** The header's workspace label: "Member workspace", "Moderator workspace", "Admin workspace". Plain text, quiet, wraps rather than truncates. */
export function WorkspaceLabel({ className }: { className?: string }) {
  const auth = useAuth();
  const t = useT();
  const kind = workspaceKind(auth?.roles);
  return (
    <span
      data-workspace={kind}
      className={cn("rounded-grove-pill border border-border bg-surface-subtle px-2.5 py-1 text-xs font-medium leading-snug text-text-secondary", className)}
    >
      {t(`workspace.${kind}`)}
    </span>
  );
}
