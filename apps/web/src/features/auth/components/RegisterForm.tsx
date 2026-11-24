"use client";

import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { CandidateTypeSchema, DateOfBirthSchema, MINIMUM_AGE, OptionalWhatsappNumberSchema, type CandidateType } from "@packetpulse/types";
import { CandidateTypeChoice } from "@/features/onboarding/components/DetailsFields";
import { latestAdultBirthDate } from "@/features/onboarding/lib/details-schemas";
import { RegistrationConsents } from "@/features/privacy/components/RegistrationConsents";
import { privacyApi, privacyKeys } from "@/features/privacy/api/privacy.api";
import { buildRegistrationConsents, missingRequired, missingRequiredMessage, type RegistrationTicks } from "@/features/privacy/lib/consent-logic";
import { authApi } from "../api/auth.api";
import { AuthField } from "./AuthField";
import { AuthHeader } from "./AuthHeader";
import { FormErrorSummary } from "./FormErrorSummary";
import { rememberEmailToVerify } from "../lib/verify-handoff";
import { localiseSchemaMessage } from "../lib/server-messages";
import { useNewPasswordRegistration } from "../lib/use-new-password-registration";
import { Turnstile, useCaptcha } from "@/shared/components/Turnstile";
import { PasswordField } from "@/shared/components/PasswordField";
import { PasswordMatch } from "@/shared/components/PasswordRequirements";
import { newPasswordSchema, passwordHint, withLocalisedPasswordErrors } from "@/shared/components/password-logic";
import { FormSection } from "@/shared/ui/cards/FormSection";
import { Alert } from "@/shared/ui/primitives/Alert";
import { Button } from "@/shared/ui/primitives/Button";
import { applyServerFormError } from "@/shared/api/form-errors";
import { ApiError, apiFieldErrors } from "@/shared/api/http-client";
import { useT } from "@/shared/i18n";

const FORM_FIELDS = ["ageConfirmed", "candidateType", "confirmPassword", "dateOfBirth", "email", "firstName", "lastName", "password", "whatsappNumber"] as const;
// The order the summary lists problems in: the order of the form.
const SUMMARY_ORDER = ["firstName", "lastName", "email", "whatsappNumber", "candidateType", "dateOfBirth", "ageConfirmed", "password", "confirmPassword"] as const;
const EMAIL_TAKEN = "An account with this email already exists";

// PRD-001 / SCR-003: "registers with email and a password or passkey". PRD-002: Fresher or Experienced. PRD-004 /
// OPEN-20: 18 or older from the date of birth, so an under-18 date creates no account. OPEN-13: the password is at
// least 12 characters with no composition rules and a breach check. confirmPassword is client-only and is not
// sent. Consent is not a form field: the ticks are held beside the form and sent as the accepted policy versions
// (TASK-025), which the server checks and records.
export function RegisterForm() {
  const t = useT();
  const router = useRouter();
  const captcha = useCaptcha();
  const policies = useQuery({ queryKey: privacyKeys.policies, queryFn: privacyApi.policies, staleTime: 60_000 });
  const [ticks, setTicks] = useState<RegistrationTicks>({});
  const [consentError, setConsentError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const schema = z
    .object({
      firstName: z.string().trim().min(1, t("auth.register.error.firstName")).max(100),
      lastName: z.string().trim().min(1, t("auth.register.error.lastName")).max(100),
      email: z.string().email(t("auth.error.email")),
      password: newPasswordSchema(t),
      confirmPassword: z.string(),
      whatsappNumber: OptionalWhatsappNumberSchema,
      candidateType: CandidateTypeSchema,
      dateOfBirth: z.string().min(1, t("auth.register.error.dateOfBirth")).pipe(DateOfBirthSchema),
      ageConfirmed: z.literal(true, { errorMap: () => ({ message: t("auth.register.error.ageConfirmed") }) }),
    })
    .refine((data) => data.password === data.confirmPassword, { message: t("password.error.mismatch"), path: ["confirmPassword"] });
  type Values = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    watch,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting, submitCount },
  } = useForm<Values>({ resolver: zodResolver(schema), mode: "onTouched" });
  const candidateType = watch("candidateType") as CandidateType | undefined;
  const password = watch("password") ?? "";
  const confirm = watch("confirmPassword") ?? "";
  const passwordRegistration = useNewPasswordRegistration(register("password"), { setError: setError as never, clearErrors: clearErrors as never, errorType: () => errors.password?.type });

  const mutation = useMutation({
    mutationFn: authApi.register,
    // Under instant access (DEC-035 switch) a code was just emailed: go straight to the code screen.
    // Otherwise the account waits for an admin, exactly as before.
    onSuccess: (res, vars) => {
      if (res.emailCodeSent) {
        rememberEmailToVerify(vars.email);
        router.push("/verify-email?sent=1");
      } else {
        router.push("/login?registered=true");
      }
    },
    onError: (err) => {
      setAttempt((n) => n + 1);
      // A policy changed while the form was open: reload what is in force and ask again.
      if (err instanceof ApiError && err.status === 409 && /was updated/i.test(String((err.body as { message?: string } | null)?.message ?? ""))) {
        setTicks({});
        void policies.refetch();
      }
      const consentFieldError = apiFieldErrors(err).consents;
      if (consentFieldError) setConsentError(consentFieldError);
      // The address is already registered: say so on the email field, not as a form-level error.
      if (err instanceof ApiError && err.status === 409 && (err.body as { message?: string } | null)?.message === EMAIL_TAKEN) {
        setError("email", { message: t("auth.server.emailTaken") }, { shouldFocus: true });
      } else {
        applyServerFormError(withLocalisedPasswordErrors(setError as never, t), err, FORM_FIELDS, t("auth.register.error.failed"));
      }
      if (captcha.enabled) captcha.reset();
    },
  });

  // Shows the consent error beside any other field errors, so one click reveals everything missing.
  function consentsComplete(focus: boolean): boolean {
    const list = policies.data ?? [];
    const missing = missingRequired(list, ticks);
    if (list.length > 0 && missing.length === 0) {
      setConsentError("");
      return true;
    }
    setConsentError(list.length === 0 ? t("auth.register.error.termsLoad") : missingRequiredMessage(missing));
    if (focus) document.getElementById(`consent-${missing[0] ?? "terms"}`)?.focus();
    return false;
  }

  function onSubmit(values: Values) {
    const list = policies.data ?? [];
    if (!consentsComplete(true)) {
      setAttempt((n) => n + 1);
      return;
    }
    mutation.mutate({
      firstName: values.firstName,
      lastName: values.lastName,
      email: values.email,
      password: values.password,
      whatsappNumber: values.whatsappNumber,
      candidateType: values.candidateType,
      dateOfBirth: values.dateOfBirth,
      ageConfirmed: true,
      consents: buildRegistrationConsents(list, ticks),
      captchaToken: captcha.token,
    });
  }

  const message = (name: (typeof SUMMARY_ORDER)[number]) => {
    const raw = errors[name]?.message;
    return typeof raw === "string" ? localiseSchemaMessage(raw, t) : undefined;
  };
  const summary = [
    ...SUMMARY_ORDER.flatMap((name) => {
      const m = message(name);
      return m ? [{ fieldId: name, message: m }] : [];
    }),
    ...(consentError ? [{ fieldId: "consent-terms", message: consentError }] : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      <AuthHeader
        icon={UserPlus}
        title={t("auth.register.title")}
        description={
          <>
            {t("auth.register.description")}{" "}
            <Link href="/login" className="font-medium text-text underline">
              {t("auth.register.signInLink")}
            </Link>
          </>
        }
      />

      <form
        method="post"
        onSubmit={handleSubmit(onSubmit, () => {
          setAttempt((n) => n + 1);
          void consentsComplete(false);
        })}
        noValidate
        className="flex flex-col gap-4"
      >
        {submitCount > 0 && <FormErrorSummary errors={summary} focusKey={attempt} />}

        <FormSection title={t("auth.register.details.section")} why={t("auth.register.details.why")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <AuthField id="firstName" autoComplete="given-name" label={t("auth.field.firstName")} error={message("firstName")} {...register("firstName")} />
            <AuthField id="lastName" autoComplete="family-name" label={t("auth.field.lastName")} error={message("lastName")} {...register("lastName")} />
          </div>
          <AuthField id="email" type="email" autoComplete="email" label={t("auth.field.email")} hint={t("auth.register.email.hint")} error={message("email")} {...register("email")} />
          <AuthField
            id="whatsappNumber"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            label={t("auth.field.whatsapp")}
            hint={t("auth.register.whatsapp.hint")}
            error={message("whatsappNumber")}
            {...register("whatsappNumber")}
          />
        </FormSection>

        <FormSection title={t("auth.register.about.section")} why={t("auth.register.about.why")} visibility={t("auth.register.about.visibility", { age: MINIMUM_AGE })}>
          <CandidateTypeChoice
            name="candidateType"
            value={candidateType ?? null}
            onChange={(v) => {
              setValue("candidateType", v, { shouldValidate: false });
              clearErrors("candidateType");
            }}
            error={errors.candidateType ? t("auth.register.error.candidateType") : undefined}
          />
          <AuthField
            id="dateOfBirth"
            type="date"
            max={latestAdultBirthDate()}
            autoComplete="bday"
            label={t("auth.field.dateOfBirth")}
            hint={t("auth.register.dob.hint", { age: MINIMUM_AGE })}
            error={message("dateOfBirth")}
            {...register("dateOfBirth")}
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ageConfirmed" className="flex items-start gap-2 text-small text-text">
              <input
                id="ageConfirmed"
                type="checkbox"
                className="mt-0.5 h-5 w-5 shrink-0 rounded border-input"
                aria-invalid={errors.ageConfirmed ? true : undefined}
                aria-describedby={errors.ageConfirmed ? "ageConfirmed-error" : undefined}
                {...register("ageConfirmed")}
              />
              <span>{t("auth.register.age.label", { age: MINIMUM_AGE })}</span>
            </label>
            {errors.ageConfirmed && (
              <p id="ageConfirmed-error" role="alert" className="text-small text-danger">
                {message("ageConfirmed")}
              </p>
            )}
          </div>
        </FormSection>

        <FormSection title={t("auth.register.password.section")} why={t("auth.register.password.why")}>
          <PasswordField
            id="password"
            autoComplete="new-password"
            label={t("auth.field.password")}
            hint={passwordHint(t)}
            newPassword
            value={password}
            error={message("password")}
            {...passwordRegistration}
          />
          <div className="flex flex-col gap-1.5">
            <PasswordField id="confirmPassword" autoComplete="new-password" label={t("auth.field.confirmPassword")} error={message("confirmPassword")} {...register("confirmPassword")} />
            <PasswordMatch id="confirmPassword-match" password={password} confirm={confirm} />
          </div>
        </FormSection>

        <FormSection
          title={t("auth.register.terms.section")}
          why={t("auth.register.terms.why")}
          actions={
            <Button
              type="submit"
              variant="default"
              loading={isSubmitting || mutation.isPending}
              disabled={!policies.data || (captcha.enabled && !captcha.token)}
              className="w-full sm:w-auto"
            >
              {mutation.isPending ? t("auth.register.submitting") : t("auth.register.submit")}
            </Button>
          }
        >
          {policies.isPending && (
            <p role="status" className="text-small text-text-secondary">
              {t("auth.register.termsLoading")}
            </p>
          )}
          {policies.isError && (
            <Alert variant="grove-danger">
              {t("auth.register.termsLoadFailed")}{" "}
              <button type="button" onClick={() => void policies.refetch()} className="font-medium underline">
                {t("auth.register.retry")}
              </button>
            </Alert>
          )}
          {policies.data && (
            <RegistrationConsents
              policies={policies.data}
              ticks={ticks}
              onToggle={(purpose, checked) => {
                setTicks((s) => ({ ...s, [purpose]: checked }));
                setConsentError("");
              }}
              error={consentError}
              errorId="consent-error"
            />
          )}

          {errors.root && <Alert variant="grove-danger">{errors.root.message}</Alert>}

          <Turnstile captcha={captcha} />
        </FormSection>
      </form>
    </div>
  );
}
