"use client";

import Link from "next/link";
import { useT } from "@/shared/i18n/I18nProvider";
import { SearchX } from "lucide-react";
import { StatusScreen } from "./StatusScreen";

// SCR-043 copy: "We could not find that page. Go to your dashboard, or search for
// what you need." The dashboard is the primary action; "search" is a quiet link
// to the resource library search.
export function NotFoundScreen({ mode }: { mode?: "page" | "embedded" }) {
  const t = useT();
  return (
    <StatusScreen
      mode={mode}
      icon={<SearchX className="h-6 w-6" />}
      title={t("status.notFound.title")}
      action={{ label: t("status.goToDashboard"), href: "/dashboard" }}
    >
      <p>
        {t("status.notFound.body")}{" "}
        <Link href="/resources" className="underline underline-offset-4 hover:text-foreground">
          {t("status.notFound.searchLink")}
        </Link>
        .
      </p>
    </StatusScreen>
  );
}
