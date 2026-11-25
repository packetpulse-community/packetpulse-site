"use client";

import { useEffect, useRef, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { UserRoundCheck } from "lucide-react";
import type { z } from "zod";
import {
  ONBOARDING_STEPS,
  STEP_OF_ITEM,
  UNDER_AGE_MESSAGE,
  type CandidateType,
  type MemberSkill,
  type OnboardingStatus,
  type SaveOnboardingInput,
  type Skill,
} from "@packetpulse/types";
import { SkillPicker } from "@/features/skills/components/SkillPicker";
import { ResumeCentre } from "@/features/resumes/components/ResumeCentre";
import { applyServerFormError } from "@/shared/api/form-errors";
import { ApiError } from "@/shared/api/http-client";
import { safeNext } from "@/shared/auth/safe-next";
import { useFormatters, useT } from "@/shared/i18n";
import { useLeaveGuard } from "@/shared/hooks/useLeaveGuard";
import { PageHeader } from "@/shared/components/PageHeader";
import { ReviewList, StepActions, Stepper, type ReviewSection } from "@/shared/ui/stepper";
import { cn } from "@/shared/utils/cn";
import { onboardingClientApi, onboardingKeys } from "../api/onboarding.api";
import { AboutSchema, ContactSchema, EMPTY_DETAILS, isUnderAge, toFormValues, workSchema, type DetailsFormValues } from "../lib/details-schemas";
import { maskPhone } from "../lib/review";
import { AboutFields, CandidateTypeChoice, ContactFields, WorkFields } from "./DetailsFields";
import { UnderAgeStop } from "./UnderAgeStop";

/** The six steps the server knows, then a review of every answer before the member finishes (Document 2 section 10). */
export const UI_STEPS = [...ONBOARDING_STEPS, "review"] as const;
export type UiStep = (typeof UI_STEPS)[number];
const FORM_ID = "onboarding-step-form";

interface Props {
  initial: OnboardingStatus;
  taxonomy: Skill[];
  initialSkills: MemberSkill[];
  /** ?next= from the URL, sanitised again here before use. */
  next?: string | null;
}

/** What a step form needs from the flow: report unsaved changes, and know when "save and continue later" was pressed. */
interface StepControl {
  later: React.MutableRefObject<boolean>;
  setDirty: (dirty: boolean) => void;
}

function useReportDirty(ctl: StepControl, dirty: boolean) {
  useEffect(() => {
    ctl.setDirty(dirty);
    return () => ctl.setDirty(false);
  }, [ctl, dirty]);
}

// TASK-023 / WF-001: the member picks Fresher or Experienced, completes the required details one
// short step at a time (PRD-003), reviews the parsed resume, checks every answer on a final review step
// (Document 2 section 10: "the final step shows a review before submit"), and reaches the dashboard.
// Every step is saved as it is finished, so leaving and coming back resumes at the first step with something
// missing; "Save and continue later" saves the step in front of the member first (DES-012). A changed,
// unsaved step warns before the tab or a link is left.
export function OnboardingFlow({ initial, taxonomy, initialSkills, next }: Props) {
  const t = useT();
  const router = useRouter();
  const qc = useQueryClient();
  const status = useQuery({ queryKey: onboardingKeys.status, queryFn: onboardingClientApi.status, initialData: initial, staleTime: 0 });
  const data = status.data;
  const [step, setStep] = useState<UiStep>(initial.nextStep ?? "choice");
  const [finishError, setFinishError] = useState("");
  const [underAge, setUnderAge] = useState(false);
  const [dirty, setDirty] = useState(false);
  const later = useRef(false);
  const first = useRef(true);
  const { skipNextGuard } = useLeaveGuard(dirty, t("onboarding.leaveWarning"));
  const ctl: StepControl = useRef({ later, setDirty }).current;

  // After a step change the page heading takes focus (Document 3 section 3: "focus moves to the page heading").
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const heading = document.querySelector<HTMLElement>("main h1");
    if (heading) {
      heading.tabIndex = -1;
      heading.style.outline = "none";
      heading.focus();
    }
  }, [step, underAge]);

  const index = UI_STEPS.indexOf(step);
  const goto = (s: UiStep) => {
    later.current = false;
    setFinishError("");
    setUnderAge(false);
    setStep(s);
  };
  const advance = () => goto(UI_STEPS[Math.min(index + 1, UI_STEPS.length - 1)]!);
  const back = () => goto(UI_STEPS[Math.max(index - 1, 0)]!);
  const refresh = (s: OnboardingStatus) => {
    qc.setQueryData(onboardingKeys.status, s);
    void qc.invalidateQueries({ queryKey: onboardingKeys.summary });
  };
  /** Leave for now. Everything saved so far is on the server; signing in again resumes at the first step with something missing. */
  const leaveForNow = () => {
    skipNextGuard();
    router.push("/");
  };
  /** A step was saved: carry on, or leave when the member asked to continue later. */
  const saved = (s: OnboardingStatus) => {
    refresh(s);
    if (later.current) leaveForNow();
    else advance();
  };
  const saveLater = () => {
    const form = document.getElementById(FORM_ID) as HTMLFormElement | null;
    if (form) {
      later.current = true;
      form.requestSubmit();
    } else leaveForNow();
  };

  const complete = useMutation({
    mutationFn: onboardingClientApi.complete,
    onSuccess: (s) => {
      refresh(s);
      skipNextGuard();
      router.push(safeNext(next));
      router.refresh();
    },
    onError: async (err) => {
      const body = err instanceof ApiError ? (err.body as { message?: string } | null) : null;
      setFinishError(body?.message ?? t("onboarding.finishFailed"));
      // Go to the first step that still has something missing.
      const fresh = await status.refetch();
      const firstMissing = fresh.data?.missing[0];
      if (firstMissing) setStep(STEP_OF_ITEM[firstMissing]);
    },
  });

  const steps = UI_STEPS.map((id) => ({ id, label: t(`onboarding.step.${id}`) }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={UserRoundCheck} title={underAge ? t("onboarding.underAge.heading") : t(`onboarding.step.${step}`)} description={underAge ? undefined : t(`onboarding.step.${step}.description`)} />
      <Stepper steps={steps} current={index} onStepSelect={(i) => goto(UI_STEPS[i]!)} />

      {!underAge && data.missing.length > 0 && step !== "review" && (
        <section aria-labelledby="still-needed" className="rounded-grove-control border border-border bg-surface-subtle px-4 py-3 text-sm">
          <h2 id="still-needed" className="font-medium">
            {t("onboarding.stillNeeded")}
          </h2>
          <ul className="mt-1 list-disc ps-5 text-text-secondary">
            {data.missing.map((m) => (
              <li key={m}>{t(`details.item.${m}`)}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-text-secondary">{t("onboarding.restOpen")}</p>
        </section>
      )}

      {underAge && <UnderAgeStop onBack={() => setUnderAge(false)} />}

      {!underAge && step === "choice" && <ChoiceStep ctl={ctl} current={data.candidateType} onSaved={saved} onSaveLater={saveLater} />}
      {!underAge && step === "about" && <AboutStep ctl={ctl} data={data} onUnderAge={() => setUnderAge(true)} onBack={back} onSaved={saved} onSaveLater={saveLater} />}
      {!underAge && step === "work" && <WorkStep ctl={ctl} data={data} onBack={back} onSaved={saved} onSaveLater={saveLater} />}
      {!underAge && step === "skills" && (
        <SkillsStep data={data} taxonomy={taxonomy} initialSkills={initialSkills} onBack={back} onSkillsSaved={() => void status.refetch()} onContinue={advance} onSaveLater={leaveForNow} />
      )}
      {!underAge && step === "contact" && <ContactStep ctl={ctl} data={data} onBack={back} onSaved={saved} onSaveLater={saveLater} />}
      {!underAge && step === "resume" && <ResumeStep onBack={back} onContinue={advance} onSaveLater={leaveForNow} />}
      {!underAge && step === "review" && <ReviewStep data={data} busy={complete.isPending} onBack={back} onChange={(id) => goto(id as UiStep)} onFinish={() => complete.mutate()} />}
      {finishError && (
        <p role="alert" className="text-sm text-danger">
          ⚠ {finishError}
        </p>
      )}
    </div>
  );
}

/** A form over a subset of the details, resolved by one of the shared schemas. */
function useDetailsForm(schema: z.ZodTypeAny, data: OnboardingStatus) {
  return useForm<DetailsFormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<DetailsFormValues>,
    defaultValues: { ...EMPTY_DETAILS, ...toFormValues({ ...data.values, linkedin: data.values.linkedin }) },
  });
}

interface FormStepProps {
  ctl: StepControl;
  onBack: () => void;
  onSaved: (s: OnboardingStatus) => void;
  onSaveLater: () => void;
}

function ChoiceStep({ ctl, current, onSaved, onSaveLater }: Omit<FormStepProps, "onBack"> & { current: CandidateType | null }) {
  const t = useT();
  const [value, setValue] = useState<CandidateType | null>(current);
  const [error, setError] = useState("");
  useReportDirty(ctl, value !== current);
  const save = useMutation({
    mutationFn: onboardingClientApi.save,
    onSuccess: onSaved,
    onError: (err) => {
      ctl.later.current = false;
      setError(err instanceof ApiError ? ((err.body as { message?: string } | null)?.message ?? t("onboarding.choice.failed")) : t("onboarding.choice.failed"));
    },
  });
  return (
    <form
      id={FORM_ID}
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!value) {
          ctl.later.current = false;
          return setError(t("onboarding.choice.required"));
        }
        setError("");
        save.mutate({ candidateType: value });
      }}
    >
      <p className="text-sm text-text-secondary">{t("onboarding.choice.why")}</p>
      <CandidateTypeChoice
        value={value}
        onChange={(v) => {
          setValue(v);
          setError("");
        }}
        error={error}
      />
      <StepActions isFirst isLast={false} onBack={() => {}} nextType="submit" onSaveLater={onSaveLater} pending={save.isPending} />
    </form>
  );
}

function AboutStep({ ctl, data, onUnderAge, onBack, onSaved, onSaveLater }: FormStepProps & { data: OnboardingStatus; onUnderAge: () => void }) {
  const t = useT();
  const form = useDetailsForm(AboutSchema, data);
  const { register, handleSubmit, setError, watch, formState: { errors, isDirty } } = form;
  useReportDirty(ctl, isDirty);
  const save = useMutation({
    mutationFn: onboardingClientApi.save,
    onSuccess: onSaved,
    onError: (err) => {
      ctl.later.current = false;
      const message = err instanceof ApiError ? JSON.stringify(err.body) : "";
      if (message.includes(UNDER_AGE_MESSAGE)) return onUnderAge();
      applyServerFormError(setError, err, ["dateOfBirth", "yearsOfExperience", "domain", "domainOther"], t("onboarding.step.failed"));
    },
  });
  return (
    <form
      id={FORM_ID}
      onSubmit={handleSubmit(
        (v) => {
          const out = v as unknown as z.output<typeof AboutSchema>;
          save.mutate({ dateOfBirth: out.dateOfBirth, yearsOfExperience: out.yearsOfExperience, domain: out.domain, ...(out.domain === "other" ? { domainOther: out.domainOther } : {}) });
        },
        (invalid) => {
          ctl.later.current = false;
          // PRD-004: a date that makes the member under 18 stops here; nothing is sent or saved.
          if (invalid.dateOfBirth?.message === UNDER_AGE_MESSAGE || isUnderAge(watch("dateOfBirth"))) onUnderAge();
        },
      )}
      noValidate
      className="flex flex-col gap-4"
    >
      <AboutFields register={register} errors={errors} domain={watch("domain")} />
      {errors.root && <p role="alert" className="text-sm text-danger">⚠ {errors.root.message}</p>}
      <StepActions isFirst={false} isLast={false} onBack={onBack} nextType="submit" onSaveLater={onSaveLater} pending={save.isPending} />
    </form>
  );
}

function WorkStep({ ctl, data, onBack, onSaved, onSaveLater }: FormStepProps & { data: OnboardingStatus }) {
  const t = useT();
  const experienced = data.candidateType === "experienced";
  const form = useDetailsForm(workSchema(experienced), data);
  const { register, handleSubmit, setError, formState: { errors, isDirty } } = form;
  useReportDirty(ctl, isDirty);
  const save = useMutation({
    mutationFn: onboardingClientApi.save,
    onSuccess: onSaved,
    onError: (err) => {
      ctl.later.current = false;
      applyServerFormError(setError, err, ["targetRole", "careerGoals", "currentCompany", "currentCtc", "noticePeriodDays"], t("onboarding.step.failed"));
    },
  });
  return (
    <form
      id={FORM_ID}
      onSubmit={handleSubmit(
        (v) => {
          const out = v as unknown as Record<string, string | number>;
          const body: SaveOnboardingInput = { targetRole: out.targetRole as string, careerGoals: out.careerGoals as string };
          if (experienced) Object.assign(body, { currentCompany: out.currentCompany, currentCtc: out.currentCtc, noticePeriodDays: out.noticePeriodDays });
          save.mutate(body);
        },
        () => {
          ctl.later.current = false;
        },
      )}
      noValidate
      className="flex flex-col gap-4"
    >
      {data.candidateType && <p className="text-sm text-text-secondary">{t("onboarding.work.chose", { type: t(`details.type.${data.candidateType}`) })}</p>}
      <WorkFields register={register} errors={errors} experienced={experienced} />
      {errors.root && <p role="alert" className="text-sm text-danger">⚠ {errors.root.message}</p>}
      <StepActions isFirst={false} isLast={false} onBack={onBack} nextType="submit" onSaveLater={onSaveLater} pending={save.isPending} />
    </form>
  );
}

function SkillsStep({
  data,
  taxonomy,
  initialSkills,
  onBack,
  onSkillsSaved,
  onContinue,
  onSaveLater,
}: {
  data: OnboardingStatus;
  taxonomy: Skill[];
  initialSkills: MemberSkill[];
  onBack: () => void;
  onSkillsSaved: () => void;
  onContinue: () => void;
  onSaveLater: () => void;
}) {
  const t = useT();
  const f = useFormatters();
  const hasSkill = data.values.skillCount > 0;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-text-secondary">{t("onboarding.skills.why")}</p>
      <h2 className="sr-only">{t("onboarding.skills.heading")}</h2>
      <SkillPicker taxonomy={taxonomy} initial={initialSkills} onSaved={onSkillsSaved} />
      <p role="status" className={cn("text-sm", hasSkill ? "text-state-success" : "text-text-secondary")}>
        {hasSkill ? t(data.values.skillCount === 1 ? "onboarding.skills.saved.one" : "onboarding.skills.saved.many", { count: f.number(data.values.skillCount) }) : t("onboarding.skills.none")}
      </p>
      {!hasSkill && <p className="text-xs text-text-secondary">{t("onboarding.skills.needOne")}</p>}
      <StepActions isFirst={false} isLast={false} onBack={onBack} onNext={onContinue} nextDisabled={!hasSkill} onSaveLater={onSaveLater} />
    </div>
  );
}

function ContactStep({ ctl, data, onBack, onSaved, onSaveLater }: FormStepProps & { data: OnboardingStatus }) {
  const t = useT();
  const form = useDetailsForm(ContactSchema, data);
  const { register, handleSubmit, setError, formState: { errors, isDirty } } = form;
  useReportDirty(ctl, isDirty);
  const save = useMutation({
    mutationFn: onboardingClientApi.save,
    onSuccess: onSaved,
    onError: (err) => {
      ctl.later.current = false;
      applyServerFormError(setError, err, ["linkedin", "whatsappNumber"], t("onboarding.contact.failed"));
    },
  });
  return (
    <form
      id={FORM_ID}
      onSubmit={handleSubmit(
        (v) => {
          const out = v as unknown as z.output<typeof ContactSchema>;
          save.mutate({ linkedin: out.linkedin, whatsappNumber: out.whatsappNumber });
        },
        () => {
          ctl.later.current = false;
        },
      )}
      noValidate
      className="flex flex-col gap-4"
    >
      <ContactFields register={register} errors={errors} />
      {errors.root && <p role="alert" className="text-sm text-danger">⚠ {errors.root.message}</p>}
      <StepActions isFirst={false} isLast={false} onBack={onBack} nextType="submit" onSaveLater={onSaveLater} pending={save.isPending} />
    </form>
  );
}

// WF-001 "reviews the parsed resume". Nothing is saved from a resume until the member accepts it
// (PRD-007), and nothing here is required: no resume, or a file we could not read, falls back to
// the details already entered by hand.
function ResumeStep({ onBack, onContinue, onSaveLater }: { onBack: () => void; onContinue: () => void; onSaveLater: () => void }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-text-secondary">{t("onboarding.resume.why")}</p>
      <ResumeCentre />
      <StepActions isFirst={false} isLast={false} onBack={onBack} onNext={onContinue} onSaveLater={onSaveLater} />
    </div>
  );
}

// The review before submit (Document 2 section 10). Every answer by step with a Change button; the date of
// birth and phone number are masked here (section 11.3 "masked by default").
function ReviewStep({ data, busy, onBack, onChange, onFinish }: { data: OnboardingStatus; busy: boolean; onBack: () => void; onChange: (step: string) => void; onFinish: () => void }) {
  const t = useT();
  const f = useFormatters();
  const v = data.values;
  const experienced = data.candidateType === "experienced";
  const domain = v.domain === "other" ? v.domainOther : v.domain ? t.dynamic(`details.domain.${v.domain}`, v.domain) : null;
  const sections: ReviewSection[] = [
    { stepId: "choice", title: t("onboarding.step.choice"), items: [{ label: t("details.type.legend"), value: data.candidateType ? t(`details.type.${data.candidateType}`) : null }] },
    {
      stepId: "about",
      title: t("onboarding.step.about"),
      items: [
        { label: t("details.dob"), value: v.dateOfBirth ? t("onboarding.review.private") : null },
        { label: t("details.years"), value: v.yearsOfExperience === null ? null : f.number(v.yearsOfExperience) },
        { label: t("details.domain"), value: domain },
      ],
    },
    {
      stepId: "work",
      title: t("onboarding.step.work"),
      items: [
        { label: t("details.role"), value: v.targetRole },
        { label: t("details.goals"), value: v.careerGoals },
        ...(experienced
          ? [
              { label: t("details.company"), value: v.currentCompany },
              { label: t("onboarding.review.ctc"), value: v.currentCtc === null ? null : f.rupees(v.currentCtc) },
              { label: t("details.notice"), value: v.noticePeriodDays === null ? null : f.number(v.noticePeriodDays) },
            ]
          : []),
      ],
    },
    { stepId: "skills", title: t("onboarding.step.skills"), items: [{ label: t("onboarding.review.skills"), value: v.skillCount > 0 ? f.number(v.skillCount) : null }] },
    {
      stepId: "contact",
      title: t("onboarding.step.contact"),
      items: [
        { label: t("details.linkedin"), value: v.linkedin },
        { label: t("details.whatsapp"), value: v.whatsappNumber ? maskPhone(v.whatsappNumber) : null },
      ],
    },
  ];
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-text-secondary">{t("onboarding.review.why")}</p>
      <ReviewList sections={sections} onChange={onChange} />
      {data.missing.length > 0 && <p role="status" className="text-sm text-text-secondary">{t("onboarding.review.missing")}</p>}
      <StepActions isFirst={false} isLast onBack={onBack} onNext={onFinish} pending={busy} submitLabel={t("onboarding.finish")} />
    </div>
  );
}
