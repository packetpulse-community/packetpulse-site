"use client";

import { useRef, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { UNDER_AGE_MESSAGE, type CandidateType, type OnboardingStatus, type SaveOnboardingInput } from "@packetpulse/types";
import { onboardingClientApi, onboardingKeys } from "@/features/onboarding/api/onboarding.api";
import { AboutFields, CandidateTypeChoice, ContactFields, WorkFields } from "@/features/onboarding/components/DetailsFields";
import { UnderAgeStop } from "@/features/onboarding/components/UnderAgeStop";
import { EMPTY_DETAILS, isUnderAge, profileDetailsSchema, toFormValues, type DetailsFormValues } from "@/features/onboarding/lib/details-schemas";
import { applyServerFormError } from "@/shared/api/form-errors";
import { ApiError } from "@/shared/api/http-client";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { FormSection } from "@/shared/ui/cards";
import { useT } from "@/shared/i18n";
import { useLeaveGuard } from "@/shared/hooks/useLeaveGuard";
import { cn } from "@/shared/utils/cn";
import { CandidateTypeConfirmation } from "./CandidateTypeConfirmation";

const FORM_FIELDS = [
  "dateOfBirth",
  "yearsOfExperience",
  "domain",
  "domainOther",
  "targetRole",
  "careerGoals",
  "currentCompany",
  "currentCtc",
  "noticePeriodDays",
  "linkedin",
  "whatsappNumber",
] as const;

// SCR-012 "Required details" (PRD-002, PRD-003, DEC-018). Shows what is missing, lets the member fill
// in what they have now (anything typed must pass the same rule as in onboarding), and holds the
// one-time confirmation for an existing member's proposed Fresher or Experienced choice. Applying for
// jobs stays blocked until nothing is missing (Doc 3 s2.1).
export function RequiredDetailsCard({ initial }: { initial: OnboardingStatus }) {
  const t = useT();
  const qc = useQueryClient();
  const status = useQuery({ queryKey: onboardingKeys.status, queryFn: onboardingClientApi.status, initialData: initial, staleTime: 0 });
  const data = status.data;
  const [type, setType] = useState<CandidateType | null>(data.candidateType);
  const [typeError, setTypeError] = useState("");
  const [underAge, setUnderAge] = useState(false);
  const typeRef = useRef(type);
  typeRef.current = type;
  const experienced = type === "experienced";

  const { register, handleSubmit, setError, watch, formState: { errors, isDirty } } = useForm<DetailsFormValues>({
    resolver: zodResolver(profileDetailsSchema()) as unknown as Resolver<DetailsFormValues>,
    defaultValues: { ...EMPTY_DETAILS, ...toFormValues(data.values) },
  });

  useLeaveGuard(isDirty, t("profile.required.leaveWarning"));

  const refresh = (s: OnboardingStatus) => {
    qc.setQueryData(onboardingKeys.status, s);
    void qc.invalidateQueries({ queryKey: onboardingKeys.summary });
  };
  const save = useMutation({
    mutationFn: onboardingClientApi.save,
    onSuccess: (s) => {
      refresh(s);
      toast.success(s.missing.length === 0 ? t("profile.required.savedAll") : t("profile.required.saved"));
    },
    onError: (err) => {
      if (err instanceof ApiError && JSON.stringify(err.body).includes(UNDER_AGE_MESSAGE)) return setUnderAge(true);
      applyServerFormError(setError, err, FORM_FIELDS, t("profile.required.failed"));
    },
  });

  if (underAge) return <UnderAgeStop onBack={() => setUnderAge(false)} />;

  const needsConfirmation = data.candidateTypeNeedsConfirmation && data.candidateType !== null;

  return (
    <div id="required-details">
      <FormSection
        title={t("profile.required.title")}
        why={t("profile.required.why")}
        visibility={t("profile.required.visibility")}
        errors={Object.entries(errors)
          .filter(([key, e]) => key !== "root" && e && "message" in e && typeof e.message === "string")
          .map(([key, e]) => ({ fieldId: key, message: (e as { message: string }).message }))}
      >
        {needsConfirmation && (
          <CandidateTypeConfirmation
            proposed={data.candidateType!}
            onConfirmed={(s) => {
              refresh(s);
              setType(s.candidateType);
              toast.success(t("profile.required.thanks"));
            }}
          />
        )}

        {data.missing.length > 0 ? (
          <section aria-labelledby="missing-title" className="rounded-grove-control border border-border bg-surface-subtle px-4 py-3 text-sm">
            <h3 id="missing-title" className="font-medium">
              {t("onboarding.stillNeeded")}
            </h3>
            <ul className="mt-1 list-disc pl-5 text-muted-foreground">
              {data.missing.map((m) => (
                <li key={m}>{t(`details.item.${m}`)}</li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">{t("profile.required.skillsHint")}</p>
          </section>
        ) : (
          <p role="status" className="rounded-grove-control border border-border bg-surface-subtle px-4 py-3 text-sm">
            {t("profile.required.complete")}
          </p>
        )}

        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={handleSubmit(
            (v) => {
              setTypeError("");
              const out = v as unknown as Record<string, string | number | undefined>;
              const body: Record<string, unknown> = {};
              for (const key of FORM_FIELDS) if (out[key] !== undefined && out[key] !== "") body[key] = out[key];
              if (out.domain !== "other") delete body.domainOther;
              if (type && type !== data.candidateType) body.candidateType = type;
              else if (type && data.candidateTypeNeedsConfirmation) body.candidateType = type;
              if (!type) return setTypeError(t("onboarding.choice.required"));
              save.mutate(body as SaveOnboardingInput);
            },
            (invalid) => {
              // PRD-004: under 18 stops here; nothing is sent.
              if (invalid.dateOfBirth?.message === UNDER_AGE_MESSAGE || isUnderAge(watch("dateOfBirth"))) setUnderAge(true);
            },
          )}
        >
          <CandidateTypeChoice value={type} onChange={(v) => { setType(v); setTypeError(""); }} error={typeError} name="candidateType" />
          <AboutFields register={register} errors={errors} domain={watch("domain")} />
          <WorkFields register={register} errors={errors} experienced={experienced} />
          <ContactFields register={register} errors={errors} />
          {errors.root && <p role="alert" className="text-sm text-danger">⚠ {errors.root.message}</p>}
          <button type="submit" disabled={save.isPending} className={cn(buttonVariants({ variant: "gradient" }), "w-fit")}>
            {save.isPending ? t("common.saving") : t("profile.required.save")}
          </button>
        </form>
      </FormSection>
    </div>
  );
}
