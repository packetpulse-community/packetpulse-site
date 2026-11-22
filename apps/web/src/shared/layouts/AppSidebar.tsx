"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { useAuth } from "@/shared/auth/AuthProvider";
import { primaryRoleId } from "@/shared/auth/permissions";
import { navigationFor } from "@/shared/config/navigation";
import { authApi } from "@/features/auth/api/auth.api";
import { useT } from "@/shared/i18n/I18nProvider";
import { BrandLogo } from "@/shared/components/BrandLogo";
import { SidebarNav } from "./SidebarNav";

// Persistent left navigation, 232 px from 1024 px (Document 2 §7). Below 1024 px the
// MobileTabBar takes over, so this rail is simply not rendered there.
export function AppSidebar() {
  const router = useRouter();
  const auth = useAuth();
  const t = useT();
  const { sidebar } = useMemo(() => navigationFor(auth), [auth]);

  async function handleLogout() {
    await authApi.logout();
    router.push("/login");
    router.refresh();
  }

  const initials = auth ? `${auth.firstName[0] ?? ""}${auth.lastName[0] ?? ""}`.toUpperCase() : "";

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[232px] flex-col border-r border-border bg-surface lg:flex">
      <div className="flex h-16 items-center border-b border-border px-4">
        <Link href="/dashboard" className="flex items-center gap-2 font-semibold">
          <BrandLogo />
        </Link>
      </div>

      <nav aria-label={t("nav.main")} className="flex flex-1 flex-col gap-1 overflow-y-auto p-4">
        <SidebarNav sections={sidebar} />
      </nav>

      <div className="border-t border-border p-4">
        <div className="mb-2 flex items-center gap-3 px-1">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            {initials || "U"}
          </span>
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-medium text-text">
              {auth?.firstName} {auth?.lastName}
            </span>
            <span className="text-xs text-muted-foreground">{t.dynamic(`role.${auth ? primaryRoleId(auth) : "member"}`, "Member")}</span>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-grove-control px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-surface-subtle hover:text-text"
        >
          <LogOut className="h-5 w-5" aria-hidden="true" />
          {t("common.logOut")}
        </button>
      </div>
    </aside>
  );
}
