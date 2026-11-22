"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { UpdateSiteSettingsSchema, type UpdateSiteSettingsDto } from "@packetpulse/types";
import { adminClientApi, type SiteSettings } from "../api/admin.api";
import { cn } from "@/shared/utils/cn";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/shared/ui/primitives/Card";
import { applyServerFormError } from "@/shared/api/form-errors";

const FORM_FIELDS = ["adminEmail", "apiRateLimit", "maxUploadSizeMb", "maxUserResourcesCount", "sessionTimeoutMinutes", "siteDescription", "siteName"] as const;

const inputClass = "w-full rounded-grove-control border border-input bg-background px-3 py-2 text-sm";

// Only siteName, maintenanceMode and registrationEnabled are enforced by the backend today (threat T-12);
// every other field is stored but changes nothing, so say so next to it.
function NotActiveNote() {
  return (
    <p className="text-xs text-muted-foreground">
      <span aria-hidden="true">⚠ </span>Saved, but not active yet: this setting has no effect on the site.
    </p>
  );
}

export function SettingsForm({ settings }: { settings: SiteSettings }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<UpdateSiteSettingsDto>({
    resolver: zodResolver(UpdateSiteSettingsSchema),
    defaultValues: {
      siteName: settings.siteName,
      siteDescription: settings.siteDescription,
      maintenanceMode: settings.maintenanceMode,
      registrationEnabled: settings.registrationEnabled,
      maxUploadSizeMb: settings.maxUploadSizeMb,
      maxUserResourcesCount: settings.maxUserResourcesCount,
      emailVerificationRequired: settings.emailVerificationRequired,
      adminEmail: settings.adminEmail,
      apiRateLimit: settings.apiRateLimit,
      sessionTimeoutMinutes: settings.sessionTimeoutMinutes,
      theme: settings.theme,
      logLevel: settings.logLevel,
    },
  });

  const mutation = useMutation({
    mutationFn: adminClientApi.updateSettings,
    onSuccess: () => toast.success("Settings saved"),
    onError: (err) => applyServerFormError(setError, err, FORM_FIELDS, "Could not save settings"),
  });

  return (
    <form onSubmit={handleSubmit((dto) => mutation.mutate(dto))} className="flex flex-col gap-8">
      <Card variant="glass">
        <CardHeader>
          <CardTitle>General Settings</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="setting-siteName" className="text-sm font-medium">Site Name</label>
            <input id="setting-siteName" className={inputClass} {...register("siteName")} />
            {errors.siteName && <p className="text-sm text-destructive">{errors.siteName.message}</p>}
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="setting-adminEmail" className="text-sm font-medium">Admin Email</label>
            <input id="setting-adminEmail" type="email" className={inputClass} {...register("adminEmail")} />
            {errors.adminEmail && <p className="text-sm text-destructive">{errors.adminEmail.message}</p>}
            <NotActiveNote />
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label htmlFor="setting-siteDescription" className="text-sm font-medium">Site Description</label>
            <textarea id="setting-siteDescription" rows={2} className={inputClass} {...register("siteDescription")} />
            {errors.siteDescription && <p className="text-sm text-destructive">{errors.siteDescription.message}</p>}
            <NotActiveNote />
          </div>
        </CardContent>
      </Card>

      <Card variant="glass">
        <CardHeader>
          <CardTitle>User Settings</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...register("registrationEnabled")} />
              Enable user registration
            </label>
            <p className="text-xs text-muted-foreground">
              Active: when this is off, sign-up is refused. The same switch is on the Feature switches page.
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...register("emailVerificationRequired")} />
              Require email verification
            </label>
            <NotActiveNote />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="setting-sessionTimeoutMinutes" className="text-sm font-medium">Session Timeout (minutes)</label>
            <input id="setting-sessionTimeoutMinutes" type="number" className={inputClass} {...register("sessionTimeoutMinutes")} />
            {errors.sessionTimeoutMinutes && <p className="text-sm text-destructive">{errors.sessionTimeoutMinutes.message}</p>}
            <NotActiveNote />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="setting-maxUserResourcesCount" className="text-sm font-medium">Max Resources Per User</label>
            <input id="setting-maxUserResourcesCount" type="number" className={inputClass} {...register("maxUserResourcesCount")} />
            {errors.maxUserResourcesCount && <p className="text-sm text-destructive">{errors.maxUserResourcesCount.message}</p>}
            <NotActiveNote />
          </div>
        </CardContent>
      </Card>

      <Card variant="glass">
        <CardHeader>
          <CardTitle>System Settings</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...register("maintenanceMode")} />
              Maintenance mode
            </label>
            <p className="text-xs text-muted-foreground">When enabled, only administrators can access the site.</p>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="setting-maxUploadSizeMb" className="text-sm font-medium">Max Upload Size (MB)</label>
            <input id="setting-maxUploadSizeMb" type="number" className={inputClass} {...register("maxUploadSizeMb")} />
            {errors.maxUploadSizeMb && <p className="text-sm text-destructive">{errors.maxUploadSizeMb.message}</p>}
            <NotActiveNote />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="setting-apiRateLimit" className="text-sm font-medium">API Rate Limit (requests/minute)</label>
            <input id="setting-apiRateLimit" type="number" className={inputClass} {...register("apiRateLimit")} />
            {errors.apiRateLimit && <p className="text-sm text-destructive">{errors.apiRateLimit.message}</p>}
            <NotActiveNote />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="setting-theme" className="text-sm font-medium">Default Theme</label>
            <select id="setting-theme" className={inputClass} {...register("theme")}>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">System Default</option>
            </select>
            <NotActiveNote />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="setting-logLevel" className="text-sm font-medium">Log Level</label>
            <select id="setting-logLevel" className={inputClass} {...register("logLevel")}>
              <option value="error">Error only</option>
              <option value="warn">Warning and Error</option>
              <option value="info">Info, Warning and Error</option>
              <option value="debug">All (Debug)</option>
            </select>
            <NotActiveNote />
          </div>
        </CardContent>
      </Card>

      {errors.root && <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>}

      <div className="flex justify-end">
        <button type="submit" disabled={isSubmitting || mutation.isPending} className={cn(buttonVariants({ variant: "gradient" }))}>
          {mutation.isPending ? "Saving…" : "Save Settings"}
        </button>
      </div>
    </form>
  );
}
