"use client";

import { Toaster } from "sonner";
import { usePathname } from "next/navigation";
import { moduleForPath } from "@/shared/theme/module-scope";
import { LegacyScope } from "@/shared/theme/LegacyScope";
import { useTheme } from "@/shared/theme/useTheme";
import { CommandPalette } from "@/shared/components/CommandPalette";
import { Breadcrumbs, BreadcrumbsProvider } from "@/shared/components/Breadcrumbs";
import { RouteFocus } from "@/shared/components/RouteFocus";
import { ResendVerificationBanner } from "@/features/auth/components/ResendVerificationBanner";
import { ConsentBanner } from "@/features/privacy/components/ConsentBanner";
import { AppSidebar } from "./AppSidebar";
import { AppTopbar } from "./AppTopbar";
import { MobileTabBar } from "./MobileTabBar";

// Sidebar-based app shell (matches the legacy reference app's layout) — the
// persistent left rail + top bar is the general end-user experience now, not
// just an admin-only exception.
export function WorkflowShell({ children }: { children: React.ReactNode }) {
  const { resolved } = useTheme();
  const pathname = usePathname();
  return (
    <BreadcrumbsProvider>
      <div className="min-h-screen bg-background text-foreground">
        <Toaster theme={resolved} richColors />
        <CommandPalette />
        <RouteFocus />
        <AppSidebar />
        <div className="lg:ml-[232px]">
          <AppTopbar />
          <Breadcrumbs />
          {/* Page container (Document 2 section 7): content up to 1160 px, padding 16/24/32/40.
              data-module scopes the module accent for this page only; the shell around it stays neutral. */}
          <main
            id="main"
            tabIndex={-1}
            data-module={moduleForPath(pathname)}
            className="container flex flex-col gap-4 py-8 pb-24 outline-none lg:pb-8"
          >
            <ResendVerificationBanner />
            <ConsentBanner />
            {/* Dark tokens for screens not yet migrated to Grove (see theme/legacy-routes.ts). */}
            <LegacyScope kind="content" className="rounded-grove-panel p-4 sm:p-6">
              {children}
            </LegacyScope>
          </main>
        </div>
        <MobileTabBar />
      </div>
    </BreadcrumbsProvider>
  );
}
