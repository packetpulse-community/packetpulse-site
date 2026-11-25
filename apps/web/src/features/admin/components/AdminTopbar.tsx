"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu } from "lucide-react";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";
import { authApi } from "@/features/auth/api/auth.api";
import type { SessionUser } from "@/shared/auth/session";
import { cn } from "@/shared/utils/cn";
import { ThemeSwitch } from "@/shared/theme/ThemeSwitch";
import { useT } from "@/shared/i18n/I18nProvider";
import { LanguageSwitch } from "@/shared/i18n/LanguageSwitch";
import { WorkspaceLabel } from "@/shared/layouts/WorkspaceLabel";

interface AdminTopbarProps {
  user: SessionUser;
  onMenuClick: () => void;
}

export function AdminTopbar({ user, onMenuClick }: AdminTopbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const t = useT();

  useEffect(() => {
    if (!menuOpen) return;
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  async function handleLogout() {
    await authApi.logout();
    router.push("/login");
    router.refresh();
  }

  const initials = `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-surface px-4 lg:px-8">
      <button onClick={onMenuClick} aria-label={t("common.openMenu")} className="flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground lg:hidden">
        <Menu className="h-6 w-6" aria-hidden="true" />
      </button>
      <WorkspaceLabel className="hidden sm:inline-flex" />

      <div className="flex items-center gap-2 sm:gap-4">
        <LanguageSwitch className="hidden md:inline-flex" />
        <ThemeSwitch compact className="hidden md:inline-flex" />
        <NotificationBell />

        {/* Below 640 px the menu is anchored to the header (not the button) so longer text can never push it off screen. */}
        <div ref={menuRef} className="sm:relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            // The accessible name must start with the visible name (WCAG 2.5.3, axe label-content-name-mismatch).
            aria-label={user.firstName ? `${user.firstName}, ${t("header.account")}` : t("header.account")}
            className="flex min-h-11 items-center gap-2 text-sm text-foreground hover:text-primary-text"
          >
            <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              {initials || "A"}
            </span>
            <span className="hidden md:block">{user.firstName}</span>
            <ChevronDown className={cn("h-4 w-4 transition-transform", menuOpen && "rotate-180")} />
          </button>

          {menuOpen && (
            <div className="absolute end-4 top-full z-20 mt-1 w-64 max-w-[calc(100vw-2rem)] sm:end-0 sm:top-12 sm:mt-0 rounded-grove-card border border-border bg-surface py-1 shadow-grove-overlay">
              <Link
                href="/profile"
                onClick={() => setMenuOpen(false)}
                className="block px-4 py-2 text-sm text-popover-foreground hover:bg-surface-subtle"
              >
                {t("common.profile")}
              </Link>
              <Link
                href="/settings/notifications"
                onClick={() => setMenuOpen(false)}
                className="block px-4 py-2 text-sm text-popover-foreground hover:bg-surface-subtle"
              >
                {t("common.notificationSettings")}
              </Link>
              <div className="px-4 py-2 md:hidden">
                <p className="mb-1.5 text-xs font-medium text-text-secondary">{t("theme.label")}</p>
                <ThemeSwitch />
                <p className="mb-1.5 mt-3 text-xs font-medium text-text-secondary">{t("language.label")}</p>
                <LanguageSwitch />
              </div>
              <div className="my-1 border-t border-border" />
              <button
                onClick={handleLogout}
                className="block w-full px-4 py-2 text-start text-sm text-popover-foreground hover:bg-surface-subtle"
              >
                {t("common.logOut")}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
