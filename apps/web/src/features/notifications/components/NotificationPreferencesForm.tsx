"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useState } from "react";
import { Lock, MessageCircle } from "lucide-react";
import {
  ConfirmWhatsappNumberSchema,
  UpdateNotificationPreferencesSchema,
  type ConfirmWhatsappNumberInput,
  type NotificationPreferencesView,
  type UpdateNotificationPreferencesInput,
} from "@packetpulse/types";
import { notificationsApi } from "../api/notifications.api";
import { ApiError } from "@/shared/api/http-client";
import { cn } from "@/shared/utils/cn";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { FormSection } from "@/shared/ui/cards";
import { useFormatters, useT } from "@/shared/i18n";
import { useLeaveGuard } from "@/shared/hooks/useLeaveGuard";
import { ErrorState } from "@/shared/ui/primitives/ErrorState";
import { Skeleton } from "@/shared/ui/primitives/Skeleton";

const inputClass = "min-h-10 rounded-grove-control border border-control bg-surface px-3 py-2 [@media(pointer:coarse)]:min-h-11";
const checkboxClass = "h-4 w-4 rounded-grove-tag border-input accent-primary";

function errorMessage(err: unknown, fallback: string) {
  return err instanceof ApiError ? ((err.body as { message?: string })?.message ?? fallback) : fallback;
}

// Form values: only the switches a member may change (allowed channels, not locked). Critical
// events' email and every in-app switch are shown but are not part of the form.
function toFormValues(view: NotificationPreferencesView): UpdateNotificationPreferencesInput {
  const events: NonNullable<UpdateNotificationPreferencesInput["events"]> = {};
  for (const e of view.events) {
    const flags: { email?: boolean; whatsapp?: boolean } = {};
    if (e.channels.email.allowed && !e.channels.email.locked) flags.email = e.channels.email.enabled;
    if (e.channels.whatsapp.allowed) flags.whatsapp = e.channels.whatsapp.enabled;
    if (Object.keys(flags).length) events[e.type] = flags;
  }
  return {
    events,
    quietHoursEnabled: view.quietHoursEnabled,
    quietHoursStart: view.quietHoursStart,
    quietHoursEnd: view.quietHoursEnd,
    digestFrequency: view.digestFrequency,
    marketingOptIn: view.marketingOptIn,
    whatsappOptIn: view.whatsapp.optIn,
  };
}

// SCR-037 (Document 3): "Grid of event types by channel, quiet hours, WhatsApp opt-in with number confirmation,
// separate marketing opt-in, digest frequency | Save | In-app is always on; critical events are listed and cannot
// be switched off". Below 768 px the grid is a list of event cards (Document 3 section 3: tables become stacked
// cards), each with its three channels as labelled switches, so the same markup works at every width.
export function NotificationPreferencesForm() {
  const t = useT();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["notifications", "preferences"],
    queryFn: notificationsApi.getPreferences,
  });

  if (isPending) {
    return (
      <div role="status" aria-label={t("notifications.prefs.loading")} className="flex flex-col gap-4">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (isError) {
    return (
      <ErrorState
        title={t("notifications.prefs.error.title")}
        description={t("notifications.prefs.error.body")}
        retry={{ label: t("common.tryAgain"), onClick: () => void refetch() }}
      />
    );
  }
  return <PreferencesFormBody view={data} />;
}

function PreferencesFormBody({ view }: { view: NotificationPreferencesView }) {
  const t = useT();
  const f = useFormatters();
  const queryClient = useQueryClient();
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    watch,
    formState: { errors, isDirty },
  } = useForm<UpdateNotificationPreferencesInput>({
    resolver: zodResolver(UpdateNotificationPreferencesSchema),
    defaultValues: toFormValues(view),
  });
  // DES-012: leaving a changed form asks first.
  useLeaveGuard(isDirty, t("notifications.prefs.leaveWarning"));

  const save = useMutation({
    mutationFn: (dto: UpdateNotificationPreferencesInput) => notificationsApi.updatePreferences(dto),
    onSuccess: (updated) => {
      queryClient.setQueryData(["notifications", "preferences"], updated);
      reset(toFormValues(updated));
      setSavedAt(new Date().toISOString());
      toast.success(t("notifications.prefs.saved"));
    },
    // Entered values stay in the form on error (no reset).
    onError: (err) => setError("root", { message: errorMessage(err, t("notifications.prefs.saveFailed")) }),
  });

  const quietOn = watch("quietHoursEnabled");
  const whatsappOptIn = watch("whatsappOptIn");
  const hasNumber = !!view.whatsapp.numberMasked;
  const dailyCap = view.dailyCap;
  const channelLabel = "flex min-h-10 items-center gap-2 text-small [@media(pointer:coarse)]:min-h-11";

  return (
    <form onSubmit={handleSubmit((dto) => save.mutate(dto))} className="flex flex-col gap-6" noValidate>
      <FormSection title={t("notifications.prefs.events.title")} why={t("notifications.prefs.events.why")}>
        <ul className="flex flex-col gap-3">
          {view.events.map((e) => (
            <li key={e.type}>
              <fieldset className="rounded-grove-control border border-border p-3">
                <legend className="px-1 text-body font-medium [overflow-wrap:anywhere]">
                  {t.dynamic(`notifications.event.${e.type}.label`, e.label)}
                  {e.critical && (
                    <span className="ms-2 inline-flex items-center gap-1 rounded-grove-tag bg-warning-soft px-1.5 py-0.5 text-xs font-medium text-warning">
                      <Lock className="h-3 w-3" aria-hidden="true" /> {t("notifications.prefs.critical")}
                    </span>
                  )}
                  {!e.emitted && (
                    <span className="ms-2 rounded-grove-tag bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">{t("notifications.prefs.soon")}</span>
                  )}
                </legend>
                <p className="text-small text-text-secondary">{t.dynamic(`notifications.event.${e.type}.description`, e.description)}</p>
                {e.criticalCondition && (
                  <p className="text-small text-text-secondary">
                    {t.dynamic(`notifications.event.${e.type}.condition`, e.criticalCondition)}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
                  <label className={channelLabel}>
                    <input type="checkbox" checked disabled className={checkboxClass} />
                    {t("notifications.prefs.inApp")}
                    <span className="text-xs text-text-secondary">({t("notifications.prefs.alwaysOn")})</span>
                  </label>
                  {e.channels.email.allowed &&
                    (e.channels.email.locked ? (
                      <label className={channelLabel}>
                        <input type="checkbox" checked disabled className={checkboxClass} />
                        {t("notifications.prefs.email")}
                        <span className="text-xs text-text-secondary">({t("notifications.prefs.alwaysSent")})</span>
                      </label>
                    ) : (
                      <label className={channelLabel}>
                        <input type="checkbox" className={checkboxClass} {...register(`events.${e.type}.email`)} />
                        {t("notifications.prefs.email")}
                      </label>
                    ))}
                  {e.channels.whatsapp.allowed && (
                    <label className={channelLabel}>
                      <input type="checkbox" disabled={!whatsappOptIn} className={checkboxClass} {...register(`events.${e.type}.whatsapp`)} />
                      {t("notifications.prefs.whatsapp")}
                    </label>
                  )}
                </div>
              </fieldset>
            </li>
          ))}
        </ul>
        <p className="text-small text-text-secondary">{t("notifications.prefs.cap", { count: f.number(dailyCap) })}</p>
      </FormSection>

      <FormSection
        title={t("notifications.prefs.quiet.title")}
        why={t("notifications.prefs.quiet.why", { zone: view.timezone === "Asia/Kolkata" ? t("notifications.prefs.zoneIst") : view.timezone })}
      >
        <label className="flex min-h-10 items-center gap-2 text-sm font-medium">
          <input type="checkbox" className={checkboxClass} {...register("quietHoursEnabled")} />
          {t("notifications.prefs.quiet.use")}
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="quietHoursStart" className="text-sm font-medium">
              {t("notifications.prefs.quiet.from")}
            </label>
            <input id="quietHoursStart" type="time" disabled={!quietOn} className={inputClass} {...register("quietHoursStart")} />
            {errors.quietHoursStart && <p className="text-sm text-danger">⚠ {errors.quietHoursStart.message}</p>}
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="quietHoursEnd" className="text-sm font-medium">
              {t("notifications.prefs.quiet.until")}
            </label>
            <input id="quietHoursEnd" type="time" disabled={!quietOn} className={inputClass} {...register("quietHoursEnd")} />
            {errors.quietHoursEnd && <p className="text-sm text-danger">⚠ {errors.quietHoursEnd.message}</p>}
          </div>
        </div>
      </FormSection>

      <FormSection
        title={t("notifications.prefs.wa.title")}
        why={t("notifications.prefs.wa.why")}
        visibility={t("notifications.prefs.wa.visibility")}
      >
        <WhatsappNumberForm view={view} />
        <label className={cn("flex min-h-10 items-center gap-2 text-sm font-medium", !hasNumber && "opacity-60")}>
          <input type="checkbox" disabled={!hasNumber} className={checkboxClass} {...register("whatsappOptIn")} />
          {t("notifications.prefs.wa.optIn")}
        </label>
        {!hasNumber && <p className="text-small text-text-secondary">{t("notifications.prefs.wa.needNumber")}</p>}
        {!view.whatsapp.providerConfigured && <p className="text-small text-text-secondary">{t("notifications.prefs.wa.notOn")}</p>}
      </FormSection>

      <FormSection title={t("notifications.prefs.digest.title")}>
        <div className="flex flex-col gap-1">
          <label htmlFor="digestFrequency" className="text-sm font-medium">
            {t("notifications.prefs.digest.label")}
          </label>
          <select id="digestFrequency" className={cn(inputClass, "w-fit max-w-full")} {...register("digestFrequency")}>
            <option value="off">{t("notifications.prefs.digest.off")}</option>
            <option value="daily">{t("notifications.prefs.digest.daily")}</option>
            <option value="weekly">{t("notifications.prefs.digest.weekly")}</option>
          </select>
          <p className="text-small text-text-secondary">{t("notifications.prefs.digest.help")}</p>
          {errors.digestFrequency && <p className="text-sm text-danger">⚠ {errors.digestFrequency.message}</p>}
        </div>
        <div className="flex flex-col gap-1">
          <label className="flex min-h-10 items-center gap-2 text-sm font-medium">
            <input type="checkbox" className={checkboxClass} {...register("marketingOptIn")} />
            {t("notifications.prefs.marketing.label")}
          </label>
          <p className="text-small text-text-secondary">{t("notifications.prefs.marketing.help")}</p>
        </div>
      </FormSection>

      {errors.root && (
        <p role="alert" className="text-sm text-danger">
          ⚠ {errors.root.message}
        </p>
      )}
      {savedAt && !isDirty && (
        <p role="status" className="text-small text-state-success">
          ✓ {t("notifications.prefs.savedAt", { time: f.dateTime(savedAt) })}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          disabled={!isDirty || save.isPending}
          onClick={() => reset(toFormValues(view))}
          className={buttonVariants({ variant: "outline" })}
        >
          {t("notifications.prefs.discard")}
        </button>
        <button type="submit" disabled={save.isPending || !isDirty} className={buttonVariants({ variant: "gradient" })}>
          {save.isPending ? t("common.saving") : t("notifications.prefs.save")}
        </button>
      </div>
    </form>
  );
}

// Number confirmation is its own small form (a form cannot nest inside the settings form).
function WhatsappNumberForm({ view }: { view: NotificationPreferencesView }) {
  const t = useT();
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ConfirmWhatsappNumberInput>({ resolver: zodResolver(ConfirmWhatsappNumberSchema) });

  const confirm = useMutation({
    mutationFn: (dto: ConfirmWhatsappNumberInput) => notificationsApi.confirmWhatsappNumber(dto),
    onSuccess: () => {
      toast.success(t("notifications.prefs.wa.requested"));
      void queryClient.invalidateQueries({ queryKey: ["notifications", "preferences"] });
    },
    onError: (err) => setError("number", { message: errorMessage(err, t("notifications.prefs.wa.failed")) }),
  });

  const status = view.whatsapp.confirmedAt
    ? t("notifications.prefs.wa.confirmed")
    : view.whatsapp.confirmationRequestedAt
      ? t("notifications.prefs.wa.pending")
      : null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-1">
        <label htmlFor="whatsappNumber" className="text-sm font-medium">
          {t("notifications.prefs.wa.number")}
        </label>
        <div className="flex flex-wrap items-start gap-2">
          <input
            id="whatsappNumber"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+919876543210"
            aria-describedby="whatsappNumberHelp"
            className={cn(inputClass, "w-full sm:w-64")}
            {...register("number")}
          />
          <button
            type="button"
            disabled={confirm.isPending}
            onClick={() => void handleSubmit((dto) => confirm.mutate(dto))()}
            className={cn(buttonVariants({ variant: "outline" }), "gap-2")}
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            {confirm.isPending ? t("common.saving") : t("notifications.prefs.wa.confirm")}
          </button>
        </div>
        {errors.number && <p className="text-sm text-danger">⚠ {errors.number.message}</p>}
        <p id="whatsappNumberHelp" className="text-small text-text-secondary">
          {t("notifications.prefs.wa.format")}
          {view.whatsapp.numberMasked && <> {t("notifications.prefs.wa.onFile", { number: view.whatsapp.numberMasked, status: status ?? "" })}</>}
        </p>
      </div>
    </div>
  );
}
