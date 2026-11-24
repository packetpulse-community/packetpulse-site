"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { UpdateProfileSchema, type UpdateProfileDto } from "@packetpulse/types";
import { profileClientApi } from "../api/profile.api";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { FormSection } from "@/shared/ui/cards";
import { useT } from "@/shared/i18n";
import { useLeaveGuard } from "@/shared/hooks/useLeaveGuard";
import type { SessionUser } from "@/shared/auth/session";
import { applyServerFormError } from "@/shared/api/form-errors";

const FORM_FIELDS = ["bio", "firstName", "lastName", "whatsappNumber"] as const;

const inputClass = "min-h-10 w-full rounded-grove-control border border-control bg-surface px-3 py-2 [@media(pointer:coarse)]:min-h-11";

// Names are up to 60 characters (Document 2 section 11.3). A form section: heading, why we ask, fields, errors,
// save; sensitive fields say who sees them (DES-011). A changed form warns before it is left (DES-012).
export function EditProfileForm({ user }: { user: SessionUser }) {
  const t = useT();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<UpdateProfileDto>({
    resolver: zodResolver(UpdateProfileSchema),
    defaultValues: {
      firstName: user.firstName,
      lastName: user.lastName,
      bio: user.bio ?? "",
    },
  });
  useLeaveGuard(isDirty, t("profile.edit.leaveWarning"));

  const mutation = useMutation({
    mutationFn: profileClientApi.updateProfile,
    onSuccess: (_saved, dto) => {
      reset(dto);
      toast.success(t("profile.edit.saved"));
    },
    onError: (err) => applyServerFormError(setError, err, FORM_FIELDS, t("profile.edit.failed")),
  });

  const fieldErrors = FORM_FIELDS.filter((k) => errors[k]?.message).map((k) => ({ fieldId: k, message: errors[k]!.message as string }));
  const err = (k: (typeof FORM_FIELDS)[number]) =>
    errors[k] ? (
      <p id={`${k}-error`} className="text-sm text-danger">
        ⚠ {errors[k]!.message}
      </p>
    ) : null;

  return (
    <form onSubmit={handleSubmit((dto) => mutation.mutate(dto))} noValidate>
      <FormSection
        title={t("profile.edit.title")}
        why={t("profile.edit.why", { email: user.email })}
        errors={fieldErrors}
        actions={
          <>
            <button type="button" disabled={!isDirty || mutation.isPending} onClick={() => reset()} className={buttonVariants({ variant: "outline" })}>
              {t("profile.edit.discard")}
            </button>
            <button type="submit" disabled={isSubmitting || mutation.isPending || !isDirty} className={buttonVariants({ variant: "gradient" })}>
              {mutation.isPending ? t("common.saving") : t("profile.edit.save")}
            </button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="firstName" className="text-sm font-medium">
              {t("profile.edit.firstName")}
            </label>
            <input id="firstName" maxLength={60} className={inputClass} aria-invalid={errors.firstName ? true : undefined} aria-describedby={errors.firstName ? "firstName-error" : undefined} {...register("firstName")} />
            {err("firstName")}
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="lastName" className="text-sm font-medium">
              {t("profile.edit.lastName")}
            </label>
            <input id="lastName" maxLength={60} className={inputClass} aria-invalid={errors.lastName ? true : undefined} aria-describedby={errors.lastName ? "lastName-error" : undefined} {...register("lastName")} />
            {err("lastName")}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="whatsappNumber" className="text-sm font-medium">
            {t("profile.edit.whatsapp")}
          </label>
          <input id="whatsappNumber" inputMode="tel" autoComplete="tel" className={inputClass} aria-invalid={errors.whatsappNumber ? true : undefined} aria-describedby={errors.whatsappNumber ? "whatsappNumber-error" : "whatsappNumber-hint"} {...register("whatsappNumber")} />
          <p id="whatsappNumber-hint" className="text-small text-text-secondary">
            {t("profile.edit.whatsapp.hint")}
          </p>
          {err("whatsappNumber")}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="bio" className="text-sm font-medium">
            {t("profile.edit.bio")}
          </label>
          <textarea id="bio" rows={4} className={inputClass} aria-invalid={errors.bio ? true : undefined} aria-describedby={errors.bio ? "bio-error" : "bio-hint"} {...register("bio")} />
          <p id="bio-hint" className="text-small text-text-secondary">
            {t("profile.edit.bio.hint")}
          </p>
          {err("bio")}
        </div>

        {errors.root && (
          <p role="alert" className="text-sm text-danger">
            ⚠ {errors.root.message}
          </p>
        )}
      </FormSection>
    </form>
  );
}
