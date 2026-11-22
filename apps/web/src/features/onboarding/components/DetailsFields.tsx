"use client";

import type { ReactNode } from "react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { CANDIDATE_TYPES, CANDIDATE_TYPE_DESCRIPTIONS, CANDIDATE_TYPE_LABELS, DOMAIN_OPTIONS, MINIMUM_AGE, type CandidateType } from "@packetpulse/types";
import { cn } from "@/shared/utils/cn";
import type { DetailsFormValues } from "../lib/details-schemas";
import { latestAdultBirthDate } from "../lib/details-schemas";

// The field groups for PRD-003, shared by the onboarding steps and the profile page. Each field has
// a visible label, an inline error linked with aria-describedby (DES: errors beside the field), and
// a hint that says why a sensitive field is asked and who sees it (DES-011).

export const inputClass = "w-full rounded-grove-control border border-input bg-background px-3 py-2.5";

export function Field({ id, label, hint, error, optional, children }: { id: string; label: string; hint?: string; error?: string; optional?: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {optional && <span className="font-normal text-muted-foreground"> (optional)</span>}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/** aria-describedby for a field: its error when it has one, always its hint when it has one. */
export const describedBy = (id: string, hasHint: boolean, error?: string) => [hasHint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;

type Register = UseFormRegister<DetailsFormValues>;
type Errors = FieldErrors<DetailsFormValues>;
interface GroupProps {
  register: Register;
  errors: Errors;
}

function Input({ id, register, errors, label, hint, optional, type = "text", ...rest }: GroupProps & { id: keyof DetailsFormValues; label: string; hint?: string; optional?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "id">) {
  const error = errors[id]?.message;
  return (
    <Field id={id} label={label} hint={hint} error={error} optional={optional}>
      <input id={id} type={type} className={inputClass} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, !!hint, error)} {...rest} {...register(id)} />
    </Field>
  );
}

/** PRD-002: one radio group, two choices, each with its plain-language rule. */
export function CandidateTypeChoice({ value, onChange, error, name = "candidateType" }: { value: CandidateType | null; onChange: (v: CandidateType) => void; error?: string; name?: string }) {
  return (
    <fieldset className="flex flex-col gap-3" aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="mb-1 text-sm font-medium">Which describes you?</legend>
      {CANDIDATE_TYPES.map((type) => (
        <label
          key={type}
          className={cn(
            "flex cursor-pointer items-start gap-3 rounded-grove-card border p-4 focus-within:ring-[3px] focus-within:ring-ring",
            value === type ? "border-primary bg-surface-subtle" : "border-border bg-surface",
          )}
        >
          <input type="radio" name={name} value={type} checked={value === type} onChange={() => onChange(type)} className="mt-1 h-4 w-4" />
          <span className="flex flex-col gap-0.5">
            <span className="font-medium">{CANDIDATE_TYPE_LABELS[type]}</span>
            <span className="text-sm text-muted-foreground">{CANDIDATE_TYPE_DESCRIPTIONS[type]}</span>
          </span>
        </label>
      ))}
      {error && (
        <p id={`${name}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** Date of birth, years of experience, domain or industry (and "Other" in the member's words). */
export function AboutFields({ register, errors, domain }: GroupProps & { domain: string }) {
  return (
    <>
      <Input
        id="dateOfBirth"
        type="date"
        label="Date of birth"
        hint={`You must be ${MINIMUM_AGE} or older. Only you and PacketPulse staff can see this; it is never shown to companies.`}
        max={latestAdultBirthDate()}
        autoComplete="bday"
        register={register}
        errors={errors}
      />
      <Input
        id="yearsOfExperience"
        type="number"
        inputMode="numeric"
        min={0}
        max={60}
        step={1}
        label="Years of experience"
        hint="Whole years. Enter 0 if you have less than a year."
        register={register}
        errors={errors}
      />
      <Field id="domain" label="Domain or industry" error={errors.domain?.message}>
        <select id="domain" className={inputClass} aria-invalid={errors.domain ? true : undefined} aria-describedby={describedBy("domain", false, errors.domain?.message)} {...register("domain")}>
          <option value="">Choose one</option>
          {DOMAIN_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </Field>
      {domain === "other" && <Input id="domainOther" label="Your domain or industry" register={register} errors={errors} />}
    </>
  );
}

/** Role and goals for everyone; company, CTC and notice period for Experienced members only (PRD-003). */
export function WorkFields({ register, errors, experienced }: GroupProps & { experienced: boolean }) {
  return (
    <>
      <Input id="targetRole" label="Current or target role" hint="For example Network Engineer or NOC Analyst." register={register} errors={errors} />
      {experienced && (
        <>
          <Input id="currentCompany" label="Current company" autoComplete="organization" register={register} errors={errors} />
          <Input
            id="currentCtc"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            label="Current CTC (rupees per year)"
            hint="Whole rupees per year, for example 1200000. Only recruiters you are forwarded to can see this."
            register={register}
            errors={errors}
          />
          <Input
            id="noticePeriodDays"
            type="number"
            inputMode="numeric"
            min={0}
            max={365}
            step={1}
            label="Notice period (days)"
            hint="Enter 0 if you can join at once. Only recruiters you are forwarded to can see this."
            register={register}
            errors={errors}
          />
        </>
      )}
      <Field id="careerGoals" label="What do you want to achieve?" hint="A sentence or two is enough." optional error={errors.careerGoals?.message}>
        <textarea
          id="careerGoals"
          rows={3}
          className={inputClass}
          aria-invalid={errors.careerGoals ? true : undefined}
          aria-describedby={describedBy("careerGoals", true, errors.careerGoals?.message)}
          {...register("careerGoals")}
        />
      </Field>
    </>
  );
}

/** LinkedIn (PRD-005) and WhatsApp (PRD-006). */
export function ContactFields({ register, errors }: GroupProps) {
  return (
    <>
      <Input
        id="linkedin"
        type="url"
        inputMode="url"
        label="LinkedIn profile"
        placeholder="linkedin.com/in/your-name"
        hint="A link to your profile. It does not prove your skills or experience."
        autoComplete="url"
        register={register}
        errors={errors}
      />
      <Input
        id="whatsappNumber"
        type="tel"
        inputMode="tel"
        label="WhatsApp number"
        placeholder="98765 43210"
        hint="A 10-digit Indian mobile number. We use it for updates you ask for; only you and PacketPulse staff can see it."
        autoComplete="tel"
        register={register}
        errors={errors}
      />
    </>
  );
}
