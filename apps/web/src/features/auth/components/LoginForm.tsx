"use client";

import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LogIn } from "lucide-react";
import type { LoginDto } from "@packetpulse/types";
import { authApi } from "../api/auth.api";
import { SocialLoginRow } from "./SocialLoginRow";
import { AuthField } from "./AuthField";
import { AuthHeader } from "./AuthHeader";
import { Turnstile, useCaptcha } from "@/shared/components/Turnstile";
import { PasswordField } from "@/shared/components/PasswordField";
import { FormSection } from "@/shared/ui/cards/FormSection";
import { Alert } from "@/shared/ui/primitives/Alert";
import { Button } from "@/shared/ui/primitives/Button";
import { safeNext } from "@/shared/auth/safe-next";
import { applyServerFormError } from "@/shared/api/form-errors";
import { ApiError } from "@/shared/api/http-client";
import { useT } from "@/shared/i18n";
import { rememberEmailToVerify } from "../lib/verify-handoff";
import { serverMessage } from "../lib/server-messages";

const FORM_FIELDS = ["email", "password"] as const;

export function LoginForm({
  justRegistered = false,
  passwordReset = false,
  next,
}: {
  justRegistered?: boolean;
  passwordReset?: boolean;
  /** ?next= from the URL: where to return after sign-in. Sanitised here (same-site paths only). */
  next?: string | null;
}) {
  const t = useT();
  const router = useRouter();
  const captcha = useCaptcha();
  // Messages are built from the current language (Document 2 section 11.1: what happened, why, how to fix).
  const schema = z.object({
    email: z.string().email(t("auth.error.email")),
    password: z.string().min(1, t("auth.login.error.password")),
  });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginDto>({ resolver: zodResolver(schema), mode: "onTouched" });

  const mutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: () => {
      // Deep links survive sign-in: back to the page they asked for, else the dashboard.
      router.push(safeNext(next));
      router.refresh();
    },
    onError: (err, vars) => {
      // Approved (or instant access) but the email is not verified: a code was just sent, so go to
      // the code screen and come back to the page they asked for afterwards.
      if (err instanceof ApiError && (err.body as { reason?: string } | null)?.reason === "EMAIL_NOT_VERIFIED") {
        rememberEmailToVerify(vars.email);
        const target = safeNext(next, "");
        router.push(`/verify-email?sent=1${target ? `&next=${encodeURIComponent(target)}` : ""}`);
        return;
      }
      applyServerFormError(setError, serverMessage(err, t), FORM_FIELDS, t("auth.login.error.failed"));
      if (captcha.enabled) captcha.reset();
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <AuthHeader
        icon={LogIn}
        title={t("auth.login.title")}
        description={
          <>
            {t("auth.login.description")}{" "}
            <Link href="/register" className="font-medium text-text underline">
              {t("auth.login.createLink")}
            </Link>
          </>
        }
      />

      {justRegistered && <Alert variant="grove-success">{t("auth.login.registered")}</Alert>}
      {passwordReset && <Alert variant="grove-success">{t("auth.login.passwordReset")}</Alert>}

      <form method="post" onSubmit={handleSubmit((dto) => mutation.mutate({ ...dto, captchaToken: captcha.token }))} noValidate>
        <FormSection
          title={t("auth.login.section")}
          why={t("auth.login.why")}
          actions={
            <Button type="submit" variant="default" loading={isSubmitting || mutation.isPending} disabled={captcha.enabled && !captcha.token} className="w-full sm:w-auto">
              {mutation.isPending ? t("auth.login.submitting") : t("auth.login.submit")}
            </Button>
          }
        >
          <AuthField id="email" type="email" autoComplete="email" label={t("auth.field.email")} error={errors.email?.message} {...register("email")} />
          <PasswordField id="password" autoComplete="current-password" label={t("auth.field.password")} error={errors.password?.message} {...register("password")} />

          <p className="text-small">
            <Link href="/forgot-password" className="font-medium text-primary-text underline-offset-2 hover:underline">
              {t("auth.login.forgot")}
            </Link>
          </p>

          {errors.root && <Alert variant="grove-danger">{errors.root.message}</Alert>}

          <Turnstile captcha={captcha} />
        </FormSection>
      </form>

      <SocialLoginRow />
    </div>
  );
}
