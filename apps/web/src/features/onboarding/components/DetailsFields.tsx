"use client";

import type { ReactNode } from "react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { CANDIDATE_TYPES, DOMAIN_OPTIONS, MINIMUM_AGE, type CandidateType } from "@packetpulse/types";
import { useT } from "@/shared/i18n";
import { cn } from "@/shared/utils/cn";
import type { DetailsFormValues } from "../lib/details-schemas";
import { latestAdultBirthDate } from "../lib/details-schemas";

// The field groups for PRD-003, shared by the onboarding steps and the profile page. Each field has
// a visible label, an inline error linked with aria-describedby (DES: errors beside the field), and
// a hint that says why a sensitive field is asked and who sees it (DES-011).

export const inputClass = "min-h-10 w-full rounded-grove-control border border-control bg-surface px-3 py-2 [@media(pointer:coarse)]:min-h-11";

export function Field({ id, label, hint, error, optional, children }: { id: string; label: string; hint?: string; error?: string; optional?: boolean; children: ReactNode }) {
  const optionalLabel = useT()("details.optional");
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {optional && <span className="font-normal text-muted-foreground"> ({optionalLabel})</span>}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-danger">
          ⚠ {error}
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
  const t = useT();
  return (
    <fieldset className="flex flex-col gap-3" aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="mb-1 text-sm font-medium">{t("details.type.legend")}</legend>
      {CANDIDATE_TYPES.map((type) => (
        <label
          key={type}
          className={cn(
            "flex cursor-pointer items-start gap-3 rounded-grove-card border p-4 focus-within:ring-[3px] focus-within:ring-grove-focus",
            value === type ? "border-primary bg-surface-subtle" : "border-border bg-surface",
          )}
        >
          <input type="radio" name={name} value={type} checked={value === type} onChange={() => onChange(type)} className="mt-1 h-4 w-4" />
          <span className="flex flex-col gap-0.5">
            <span className="font-medium">{t(`details.type.${type}`)}</span>
            <span className="text-sm text-muted-foreground">{t(`details.type.${type}.description`)}</span>
          </span>
        </label>
      ))}
      {error && (
        <p id={`${name}-error`} role="alert" className="text-sm text-danger">
          ⚠ {error}
        </p>
      )}
    </fieldset>
  );
}

/** Date of birth, years of experience, domain or industry (and "Other" in the member's words). */
export function AboutFields({ register, errors, domain }: GroupProps & { domain: string }) {
  const t = useT();
  return (
    <>
      <Input
        id="dateOfBirth"
        type="date"
        label={t("details.dob")}
        hint={t("details.dob.hint", { age: MINIMUM_AGE })}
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
        label={t("details.years")}
        hint={t("details.years.hint")}
        register={register}
        errors={errors}
      />
      <Field id="domain" label={t("details.domain")} error={errors.domain?.message}>
        <select id="domain" className={inputClass} aria-invalid={errors.domain ? true : undefined} aria-describedby={describedBy("domain", false, errors.domain?.message)} {...register("domain")}>
          <option value="">{t("details.chooseOne")}</option>
          {DOMAIN_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {t(`details.domain.${o.value}`)}
            </option>
          ))}
        </select>
      </Field>
      {domain === "other" && <Input id="domainOther" label={t("details.domainOther")} register={register} errors={errors} />}
    </>
  );
}

/** Role and goals for everyone; company, CTC and notice period for Experienced members only (PRD-003). */
export function WorkFields({ register, errors, experienced }: GroupProps & { experienced: boolean }) {
  const t = useT();
  return (
    <>
      <Input id="targetRole" label={t("details.role")} hint={t("details.role.hint")} register={register} errors={errors} />
      {experienced && (
        <>
          <Input id="currentCompany" label={t("details.company")} autoComplete="organization" register={register} errors={errors} />
          <Input
            id="currentCtc"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            label={t("details.ctc")}
            hint={t("details.ctc.hint")}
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
            label={t("details.notice")}
            hint={t("details.notice.hint")}
            register={register}
            errors={errors}
          />
        </>
      )}
      <Field id="careerGoals" label={t("details.goals")} hint={t("details.goals.hint")} optional error={errors.careerGoals?.message}>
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
  const t = useT();
  return (
    <>
      <Input
        id="linkedin"
        type="url"
        inputMode="url"
        label={t("details.linkedin")}
        placeholder="linkedin.com/in/your-name"
        hint={t("details.linkedin.hint")}
        autoComplete="url"
        register={register}
        errors={errors}
      />
      <Input
        id="whatsappNumber"
        type="tel"
        inputMode="tel"
        label={t("details.whatsapp")}
        placeholder="98765 43210"
        hint={t("details.whatsapp.hint")}
        autoComplete="tel"
        register={register}
        errors={errors}
      />
    </>
  );
}
