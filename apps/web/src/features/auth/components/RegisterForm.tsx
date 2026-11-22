"use client";

import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock } from "lucide-react";
import { CandidateTypeSchema, DateOfBirthSchema, MINIMUM_AGE, RegisterSchema, UNDER_AGE_MESSAGE, type CandidateType } from "@packetpulse/types";
import { CandidateTypeChoice } from "@/features/onboarding/components/DetailsFields";
import { latestAdultBirthDate } from "@/features/onboarding/lib/details-schemas";
import { RegistrationConsents } from "@/features/privacy/components/RegistrationConsents";
import { privacyApi, privacyKeys } from "@/features/privacy/api/privacy.api";
import { buildRegistrationConsents, missingRequired, missingRequiredMessage, type RegistrationTicks } from "@/features/privacy/lib/consent-logic";
import { PasswordRequirements } from "@/shared/components/PasswordRequirements";
import { authApi } from "../api/auth.api";
import { Turnstile, useCaptcha } from "@/shared/components/Turnstile";
import { cn } from "@/shared/utils/cn";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { applyServerFormError } from "@/shared/api/form-errors";
import { rememberEmailToVerify } from "../lib/verify-handoff";
import { ApiError, apiFieldErrors } from "@/shared/api/http-client";

const FORM_FIELDS = ["ageConfirmed", "candidateType", "confirmPassword", "dateOfBirth", "email", "firstName", "lastName", "password", "whatsappNumber"] as const;

// confirmPassword has no backend/shared-schema equivalent — it's pure client-side validation,
// stripped back out before hitting authApi.register. Consent is not a form field: the ticks are
// held beside the form and sent as the accepted policy versions (TASK-025), which the server
// checks and records.
// SCR-003 asks for Fresher or Experienced on the Join form (PRD-002); PRD-004 / OPEN-20 check 18 or
// older from the date of birth, so an under-18 date creates no account.
const RegisterFormSchema = RegisterSchema.omit({ consents: true, professionalExperience: true }).extend({
  candidateType: CandidateTypeSchema,
  dateOfBirth: z.string().min(1, "Enter your date of birth").pipe(DateOfBirthSchema),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

type RegisterFormValues = z.infer<typeof RegisterFormSchema>;

export function RegisterForm() {
  const router = useRouter();
  const captcha = useCaptcha();
  const policies = useQuery({ queryKey: privacyKeys.policies, queryFn: privacyApi.policies, staleTime: 60_000 });
  const [ticks, setTicks] = useState<RegistrationTicks>({});
  const [consentError, setConsentError] = useState("");
  const {
    register,
    handleSubmit,
    setError,
    watch,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({ resolver: zodResolver(RegisterFormSchema) });
  const candidateType = watch("candidateType") as CandidateType | undefined;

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
      // A policy changed while the form was open: reload what is in force and ask again.
      if (err instanceof ApiError && err.status === 409 && /was updated/i.test(String((err.body as { message?: string } | null)?.message ?? ""))) {
        setTicks({});
        void policies.refetch();
      }
      const consentFieldError = apiFieldErrors(err).consents;
      if (consentFieldError) setConsentError(consentFieldError);
      applyServerFormError(setError, err, FORM_FIELDS, "Registration failed");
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
    setConsentError(list.length === 0 ? "We could not load the terms. Reload the page and try again." : missingRequiredMessage(missing));
    if (focus) document.getElementById(`consent-${missing[0] ?? "terms"}`)?.focus();
    return false;
  }

  function onSubmit(values: RegisterFormValues) {
    const list = policies.data ?? [];
    if (!consentsComplete(true)) return;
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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1 text-center">
        <h1 className="text-2xl font-bold">Create your account</h1>
        <p className="text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-foreground underline">
            Sign in
          </Link>
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit, () => void consentsComplete(false))} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="firstName" className="text-sm font-medium">
              First Name
            </label>
            <input id="firstName" placeholder="Kartik" className="rounded-md border border-input bg-background px-3 py-2.5" {...register("firstName")} />
            {errors.firstName && <p className="text-sm text-destructive">{errors.firstName.message}</p>}
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="lastName" className="text-sm font-medium">
              Last Name
            </label>
            <input id="lastName" placeholder="Binzade" className="rounded-md border border-input bg-background px-3 py-2.5" {...register("lastName")} />
            {errors.lastName && <p className="text-sm text-destructive">{errors.lastName.message}</p>}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="email" className="text-sm font-medium">
            Email Address
          </label>
          <input
            id="email"
            type="email"
            placeholder="name@gmail.com"
            className="rounded-md border border-input bg-background px-3 py-2.5"
            {...register("email")}
          />
          {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="whatsappNumber" className="text-sm font-medium">
            WhatsApp Number <span className="font-normal text-muted-foreground">(needed before you apply for jobs)</span>
          </label>
          <input
            id="whatsappNumber"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="98765 43210"
            aria-describedby={errors.whatsappNumber ? "whatsappNumber-error" : "whatsappNumber-hint"}
            aria-invalid={errors.whatsappNumber ? true : undefined}
            className="rounded-md border border-input bg-background px-3 py-2.5"
            {...register("whatsappNumber")}
          />
          <p id="whatsappNumber-hint" className="text-xs text-muted-foreground">
            A 10-digit Indian mobile number. You can add it now or when you finish your details.
          </p>
          {errors.whatsappNumber && (
            <p id="whatsappNumber-error" className="text-sm text-destructive">
              {errors.whatsappNumber.message}
            </p>
          )}
        </div>

        <CandidateTypeChoice
          name="candidateType"
          value={candidateType ?? null}
          onChange={(v) => {
            setValue("candidateType", v, { shouldValidate: false });
            clearErrors("candidateType");
          }}
          error={errors.candidateType ? "Choose Fresher or Experienced" : undefined}
        />

        <div className="flex flex-col gap-1">
          <label htmlFor="dateOfBirth" className="text-sm font-medium">
            Date of birth
          </label>
          <input
            id="dateOfBirth"
            type="date"
            max={latestAdultBirthDate()}
            autoComplete="bday"
            aria-invalid={errors.dateOfBirth ? true : undefined}
            aria-describedby={errors.dateOfBirth ? "dateOfBirth-error dateOfBirth-hint" : "dateOfBirth-hint"}
            className="rounded-md border border-input bg-background px-3 py-2.5"
            {...register("dateOfBirth")}
          />
          <p id="dateOfBirth-hint" className="text-xs text-muted-foreground">
            You must be {MINIMUM_AGE} or older. Only you and PacketPulse staff can see this; it is never shown to companies.
          </p>
          {errors.dateOfBirth && (
            <p id="dateOfBirth-error" className="text-sm text-destructive">
              {errors.dateOfBirth.message === UNDER_AGE_MESSAGE ? `${UNDER_AGE_MESSAGE}. We have not created an account.` : errors.dateOfBirth.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="password" className="text-sm font-medium">
            Password
          </label>
          <input
            id="password"
            type="password"
            placeholder="••••••••"
            className="rounded-md border border-input bg-background px-3 py-2.5"
            {...register("password")}
          />
          {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="confirmPassword" className="text-sm font-medium">
            Confirm Password
          </label>
          <input
            id="confirmPassword"
            type="password"
            placeholder="••••••••"
            className="rounded-md border border-input bg-background px-3 py-2.5"
            {...register("confirmPassword")}
          />
          {errors.confirmPassword && <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>}
        </div>

        <PasswordRequirements password={watch("password") ?? ""} confirm={watch("confirmPassword") ?? ""} />

        <div className="flex flex-col gap-1">
          <label htmlFor="ageConfirmed" className="flex items-start gap-2 text-sm">
            <input
              id="ageConfirmed"
              type="checkbox"
              className="mt-1 h-4 w-4 rounded border-input"
              aria-invalid={errors.ageConfirmed ? true : undefined}
              aria-describedby={errors.ageConfirmed ? "ageConfirmed-error" : undefined}
              {...register("ageConfirmed")}
            />
            <span>I confirm that I am 18 years old or older.</span>
          </label>
          {errors.ageConfirmed && (
            <p id="ageConfirmed-error" className="text-sm text-destructive">
              {errors.ageConfirmed.message}
            </p>
          )}
        </div>

        {policies.isPending && (
          <p role="status" className="text-sm text-muted-foreground">
            Loading the terms…
          </p>
        )}
        {policies.isError && (
          <p role="alert" className="text-sm text-destructive">
            We could not load the terms and privacy policy.{" "}
            <button type="button" onClick={() => void policies.refetch()} className="font-medium underline">
              Try again
            </button>
          </p>
        )}
        {policies.data && (
          <RegistrationConsents
            policies={policies.data}
            ticks={ticks}
            onToggle={(purpose, checked) => {
              setTicks((t) => ({ ...t, [purpose]: checked }));
              setConsentError("");
            }}
            error={consentError}
            errorId="consent-error"
          />
        )}

        {errors.root && <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>}

        <Turnstile captcha={captcha} />

        <button
          type="submit"
          disabled={isSubmitting || mutation.isPending || !policies.data || (captcha.enabled && !captcha.token)}
          className={cn(buttonVariants({ variant: "gradient" }), "w-full")}
        >
          <Lock className="h-4 w-4" />
          {mutation.isPending ? "Creating account…" : "Create account"}
        </button>
      </form>
    </div>
  );
}
