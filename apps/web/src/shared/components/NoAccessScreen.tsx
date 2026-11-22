"use client";

import { ShieldAlert } from "lucide-react";
import { useT } from "@/shared/i18n/I18nProvider";
import { StatusScreen } from "./StatusScreen";

// SCR-043 "no access": says in plain words why, and gives a valid destination
// (never a blank screen, section 12). Use it where a signed-in member opens
// something their role does not allow.
export function NoAccessScreen({
  mode,
  destination,
}: {
  mode?: "page" | "embedded";
  /** Only the target: the label is always the translated "Go to your dashboard". */
  destination?: { href: string };
}) {
  const t = useT();
  return (
    <StatusScreen
      mode={mode}
      icon={<ShieldAlert className="h-6 w-6" />}
      title={t("status.noAccess.title")}
      action={{ label: t("status.goToDashboard"), href: destination?.href ?? "/dashboard" }}
    >
      <p>{t("status.noAccess.body")}</p>
    </StatusScreen>
  );
}
