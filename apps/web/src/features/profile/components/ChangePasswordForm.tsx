"use client";

import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Lock } from "lucide-react";
import type { ChangePasswordDto } from "@packetpulse/types";
import { profileClientApi } from "../api/profile.api";
import { useNewPasswordRegistration } from "@/features/auth/lib/use-new-password-registration";
import { serverMessage } from "@/features/auth/lib/server-messages";
import { PasswordField } from "@/shared/components/PasswordField";
import { PasswordMatch } from "@/shared/components/PasswordRequirements";
import { newPasswordSchema, passwordHint, withLocalisedPasswordErrors } from "@/shared/components/password-logic";
import { Alert } from "@/shared/ui/primitives/Alert";
import { Button } from "@/shared/ui/primitives/Button";
import { applyServerFormError } from "@/shared/api/form-errors";
import { useT } from "@/shared/i18n";

const FORM_FIELDS = ["currentPassword", "newPassword"] as const;

// OPEN-13 password policy: at least 12 characters, no composition rules, a known-breach check. The current
// password is only checked against the stored one, never against the policy, so an older shorter password still
// works here. confirmNewPassword is client-only and is not sent.
export function ChangePasswordForm() {
  const t = useT();
  const schema = z
    .object({
      currentPassword: z.string().min(1, t("auth.change.error.current")),
      newPassword: newPasswordSchema(t),
      confirmNewPassword: z.string(),
    })
    .refine((data) => data.newPassword === data.confirmNewPassword, { message: t("password.error.mismatch"), path: ["confirmNewPassword"] })
    .refine((data) => data.newPassword !== data.currentPassword, { message: t("auth.change.error.same"), path: ["newPassword"] });
  type Values = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), mode: "onTouched" });
  const newPassword = watch("newPassword") ?? "";
  const confirm = watch("confirmNewPassword") ?? "";
  const newRegistration = useNewPasswordRegistration(register("newPassword"), { setError: setError as never, clearErrors: clearErrors as never, errorType: () => errors.newPassword?.type });

  const mutation = useMutation({
    mutationFn: ({ currentPassword, newPassword }: ChangePasswordDto) => profileClientApi.changePassword({ currentPassword, newPassword }),
    onSuccess: () => {
      toast.success(t("auth.change.success"));
      reset();
    },
    onError: (err) => applyServerFormError(withLocalisedPasswordErrors(setError as never, t), serverMessage(err, t), FORM_FIELDS, t("auth.change.error.failed")),
  });

  return (
    <form method="post" onSubmit={handleSubmit((dto) => mutation.mutate({ currentPassword: dto.currentPassword, newPassword: dto.newPassword }))} noValidate className="flex max-w-xl flex-col gap-4">
      <PasswordField id="currentPassword" autoComplete="current-password" label={t("auth.field.currentPassword")} error={errors.currentPassword?.message} {...register("currentPassword")} />
      <PasswordField
        id="newPassword"
        autoComplete="new-password"
        label={t("auth.field.newPassword")}
        hint={passwordHint(t)}
        newPassword
        value={newPassword}
        error={errors.newPassword?.message}
        {...newRegistration}
      />
      <div className="flex flex-col gap-1.5">
        <PasswordField id="confirmNewPassword" autoComplete="new-password" label={t("auth.field.confirmNewPassword")} error={errors.confirmNewPassword?.message} {...register("confirmNewPassword")} />
        <PasswordMatch id="confirmNewPassword-match" password={newPassword} confirm={confirm} />
      </div>

      {errors.root && <Alert variant="grove-danger">{errors.root.message}</Alert>}

      <div className="flex justify-end">
        <Button type="submit" variant="default" loading={isSubmitting || mutation.isPending}>
          <Lock className="h-4 w-4" aria-hidden="true" />
          {mutation.isPending ? t("auth.change.submitting") : t("auth.change.submit")}
        </Button>
      </div>
    </form>
  );
}
