"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import type { ForgotPasswordDto, VerifyOtpDto } from "@packetpulse/types";
import { authApi } from "../api/auth.api";
import { AuthField } from "./AuthField";
import { AuthHeader } from "./AuthHeader";
import { useNewPasswordRegistration } from "../lib/use-new-password-registration";
import { serverMessage } from "../lib/server-messages";
import { Turnstile, useCaptcha } from "@/shared/components/Turnstile";
import { PasswordField } from "@/shared/components/PasswordField";
import { PasswordMatch } from "@/shared/components/PasswordRequirements";
import { newPasswordSchema, passwordHint, withLocalisedPasswordErrors } from "@/shared/components/password-logic";
import { FormSection } from "@/shared/ui/cards/FormSection";
import { Alert } from "@/shared/ui/primitives/Alert";
import { Button } from "@/shared/ui/primitives/Button";
import { Stepper } from "@/shared/ui/stepper";
import { applyServerFormError } from "@/shared/api/form-errors";
import { useT } from "@/shared/i18n";

const EMAIL_FIELDS = ["email"] as const;
const OTP_FIELDS = ["otp"] as const;
const RESET_FIELDS = ["password", "confirmPassword"] as const;

function RequestOtpStep({ onRequested }: { onRequested: (email: string) => void }) {
  const t = useT();
  const captcha = useCaptcha();
  const schema = z.object({ email: z.string().email(t("auth.error.email")) });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordDto>({ resolver: zodResolver(schema), mode: "onTouched" });

  const mutation = useMutation({
    mutationFn: authApi.forgotPassword,
    onSuccess: (_, dto) => onRequested(dto.email),
    onError: (err) => {
      applyServerFormError(setError, serverMessage(err, t), EMAIL_FIELDS, t("auth.forgot.error.request"));
      if (captcha.enabled) captcha.reset();
    },
  });

  return (
    <form method="post" onSubmit={handleSubmit((dto) => mutation.mutate({ ...dto, captchaToken: captcha.token }))} noValidate>
      <FormSection
        title={t("auth.forgot.email.section")}
        why={t("auth.forgot.email.why")}
        actions={
          <Button type="submit" variant="default" loading={isSubmitting || mutation.isPending} disabled={captcha.enabled && !captcha.token} className="w-full sm:w-auto">
            {mutation.isPending ? t("auth.forgot.email.submitting") : t("auth.forgot.email.submit")}
          </Button>
        }
      >
        <AuthField id="email" type="email" autoComplete="email" label={t("auth.field.email")} error={errors.email?.message} {...register("email")} />
        {errors.root && <Alert variant="grove-danger">{errors.root.message}</Alert>}
        <Turnstile captcha={captcha} />
      </FormSection>
    </form>
  );
}

function VerifyOtpStep({ email, onVerified, onBack }: { email: string; onVerified: (tempToken: string) => void; onBack: () => void }) {
  const t = useT();
  const captcha = useCaptcha();
  const schema = z.object({ email: z.string().email(), otp: z.string().regex(/^\d{6}$/, t("auth.forgot.code.error")) });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<VerifyOtpDto>({ resolver: zodResolver(schema), mode: "onTouched", defaultValues: { email } });

  const mutation = useMutation({
    mutationFn: authApi.verifyOtp,
    onSuccess: (result) => onVerified(result.tempToken),
    onError: (err) => {
      applyServerFormError(setError, serverMessage(err, t), OTP_FIELDS, t("auth.forgot.code.failed"));
      if (captcha.enabled) captcha.reset();
    },
  });

  return (
    <form method="post" onSubmit={handleSubmit((dto) => mutation.mutate({ ...dto, captchaToken: captcha.token }))} noValidate>
      <FormSection
        title={t("auth.forgot.code.section")}
        why={t("auth.forgot.code.why", { email })}
        actions={
          <>
            <Button type="button" variant="secondary" onClick={onBack}>
              {t("auth.forgot.code.back")}
            </Button>
            <Button type="submit" variant="default" loading={isSubmitting || mutation.isPending} disabled={captcha.enabled && !captcha.token}>
              {mutation.isPending ? t("auth.forgot.code.submitting") : t("auth.forgot.code.submit")}
            </Button>
          </>
        }
      >
        <input type="hidden" {...register("email")} />
        <AuthField
          id="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          label={t("auth.field.code")}
          hint={t("auth.forgot.code.hint")}
          error={errors.otp?.message}
          {...register("otp")}
        />
        {errors.root && <Alert variant="grove-danger">{errors.root.message}</Alert>}
        <Turnstile captcha={captcha} />
      </FormSection>
    </form>
  );
}

function ResetPasswordStep({ tempToken }: { tempToken: string }) {
  const t = useT();
  const router = useRouter();
  // confirmPassword is client-only: it is not sent, the request is exactly { tempToken, password }.
  const schema = z
    .object({ tempToken: z.string().min(1), password: newPasswordSchema(t), confirmPassword: z.string() })
    .refine((data) => data.password === data.confirmPassword, { message: t("password.error.mismatch"), path: ["confirmPassword"] });
  type Values = z.infer<typeof schema>;
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), mode: "onTouched", defaultValues: { tempToken } });
  const password = watch("password") ?? "";
  const confirm = watch("confirmPassword") ?? "";

  const mutation = useMutation({
    mutationFn: ({ tempToken, password }: { tempToken: string; password: string }) => authApi.resetPassword({ tempToken, password }),
    onSuccess: () => router.push("/login?reset=true"),
    onError: (err) => applyServerFormError(withLocalisedPasswordErrors(setError as never, t), serverMessage(err, t), RESET_FIELDS, t("auth.forgot.reset.failed")),
  });

  const passwordRegistration = useNewPasswordRegistration(register("password"), { setError: setError as never, clearErrors: clearErrors as never, errorType: () => errors.password?.type });
  return (
    <form method="post" onSubmit={handleSubmit((dto) => mutation.mutate({ tempToken: dto.tempToken, password: dto.password }))} noValidate>
      <FormSection
        title={t("auth.forgot.reset.section")}
        why={t("auth.forgot.reset.why")}
        actions={
          <Button type="submit" variant="default" loading={isSubmitting || mutation.isPending}>
            {mutation.isPending ? t("auth.forgot.reset.submitting") : t("auth.forgot.reset.submit")}
          </Button>
        }
      >
        <input type="hidden" {...register("tempToken")} />
        <PasswordField
          id="password"
          autoComplete="new-password"
          label={t("auth.field.newPassword")}
          hint={passwordHint(t)}
          newPassword
          value={password}
          error={errors.password?.message}
          {...passwordRegistration}
        />
        <div className="flex flex-col gap-1.5">
          <PasswordField id="confirmPassword" autoComplete="new-password" label={t("auth.field.confirmPassword")} error={errors.confirmPassword?.message} {...register("confirmPassword")} />
          <PasswordMatch id="confirmPassword-match" password={password} confirm={confirm} />
        </div>
        {errors.root && <Alert variant="grove-danger">{errors.root.message}</Alert>}
      </FormSection>
    </form>
  );
}

type Step = { stage: "request" } | { stage: "verify"; email: string } | { stage: "reset"; tempToken: string };

export function ForgotPasswordFlow() {
  const t = useT();
  const [step, setStep] = useState<Step>({ stage: "request" });
  const index = step.stage === "request" ? 0 : step.stage === "verify" ? 1 : 2;

  return (
    <div className="flex flex-col gap-6">
      <AuthHeader
        icon={KeyRound}
        title={t("auth.forgot.title")}
        description={
          <>
            {t("auth.forgot.description")}{" "}
            <Link href="/login" className="font-medium text-text underline">
              {t("auth.forgot.signInLink")}
            </Link>
          </>
        }
      />
      <Stepper
        current={index}
        steps={[
          { id: "email", label: t("auth.forgot.step.email") },
          { id: "code", label: t("auth.forgot.step.code") },
          { id: "password", label: t("auth.forgot.step.password") },
        ]}
      />

      {step.stage === "request" && <RequestOtpStep onRequested={(email) => setStep({ stage: "verify", email })} />}
      {step.stage === "verify" && <VerifyOtpStep email={step.email} onVerified={(tempToken) => setStep({ stage: "reset", tempToken })} onBack={() => setStep({ stage: "request" })} />}
      {step.stage === "reset" && <ResetPasswordStep tempToken={step.tempToken} />}
    </div>
  );
}
