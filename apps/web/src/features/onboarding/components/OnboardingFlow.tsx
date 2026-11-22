"use client";

import { useEffect, useRef, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { z } from "zod";
import {
  CANDIDATE_TYPE_LABELS,
  ONBOARDING_ITEM_LABELS,
  ONBOARDING_STEPS,
  STEP_OF_ITEM,
  UNDER_AGE_MESSAGE,
  type CandidateType,
  type MemberSkill,
  type OnboardingStatus,
  type OnboardingStep,
  type SaveOnboardingInput,
  type Skill,
} from "@packetpulse/types";
import { SkillPicker } from "@/features/skills/components/SkillPicker";
import { ResumeCentre } from "@/features/resumes/components/ResumeCentre";
import { applyServerFormError } from "@/shared/api/form-errors";
import { ApiError } from "@/shared/api/http-client";
import { safeNext } from "@/shared/auth/safe-next";
import { cn } from "@/shared/utils/cn";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { onboardingClientApi, onboardingKeys } from "../api/onboarding.api";
import { AboutSchema, ContactSchema, EMPTY_DETAILS, isUnderAge, toFormValues, workSchema, type DetailsFormValues } from "../lib/details-schemas";
import { AboutFields, CandidateTypeChoice, ContactFields, WorkFields } from "./DetailsFields";
import { UnderAgeStop } from "./UnderAgeStop";

const STEP_TITLE: Record<OnboardingStep, string> = {
  choice: "Fresher or Experienced",
  about: "About you",
  work: "Your work and goals",
  skills: "Your skills",
  contact: "LinkedIn and WhatsApp",
  resume: "Your resume",
};

interface Props {
  initial: OnboardingStatus;
  taxonomy: Skill[];
  initialSkills: MemberSkill[];
  /** ?next= from the URL, sanitised again here before use. */
  next?: string | null;
}

// TASK-023 / WF-001: the member picks Fresher or Experienced, completes the required details one
// short step at a time (PRD-003), reviews the parsed resume, and reaches the dashboard. Every step is
// saved as it is finished, so leaving and coming back resumes at the first step with something
// missing. The resume step is the only one with nothing required: a parse failure falls back to
// manual entry. "Still needed" always lists what is missing, in the order the flow asks for it.
export function OnboardingFlow({ initial, taxonomy, initialSkills, next }: Props) {
  const router = useRouter();
  const qc = useQueryClient();
  const status = useQuery({ queryKey: onboardingKeys.status, queryFn: onboardingClientApi.status, initialData: initial, staleTime: 0 });
  const data = status.data;
  const [step, setStep] = useState<OnboardingStep>(initial.nextStep ?? "choice");
  const [finishError, setFinishError] = useState("");
  const [underAge, setUnderAge] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step, underAge]);

  const index = ONBOARDING_STEPS.indexOf(step);
  const goto = (s: OnboardingStep) => {
    setFinishError("");
    setUnderAge(false);
    setStep(s);
  };
  const advance = () => goto(ONBOARDING_STEPS[Math.min(index + 1, ONBOARDING_STEPS.length - 1)]!);
  const back = () => goto(ONBOARDING_STEPS[Math.max(index - 1, 0)]!);
  const refresh = (s: OnboardingStatus) => {
    qc.setQueryData(onboardingKeys.status, s);
    void qc.invalidateQueries({ queryKey: onboardingKeys.summary });
  };

  const complete = useMutation({
    mutationFn: onboardingClientApi.complete,
    onSuccess: (s) => {
      refresh(s);
      router.push(safeNext(next));
      router.refresh();
    },
    onError: async (err) => {
      const body = err instanceof ApiError ? (err.body as { message?: string } | null) : null;
      setFinishError(body?.message ?? "We could not finish. Please try again.");
      // Go to the first step that still has something missing.
      const fresh = await status.refetch();
      const firstMissing = fresh.data?.missing[0];
      if (firstMissing) setStep(STEP_OF_ITEM[firstMissing]);
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1 text-center">
        <p className="text-sm text-muted-foreground">
          Step {index + 1} of {ONBOARDING_STEPS.length}
        </p>
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold outline-none">
          {underAge ? "We cannot create a profile" : STEP_TITLE[step]}
        </h1>
      </div>

      <ol className="flex items-center justify-center gap-2" aria-label="Progress">
        {ONBOARDING_STEPS.map((s, i) => (
          <li key={s} aria-current={s === step ? "step" : undefined} className="flex items-center">
            <span
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full border text-xs font-medium",
                s === step ? "border-primary bg-primary text-primary-foreground" : i < index ? "border-primary text-primary-text" : "border-border text-muted-foreground",
              )}
            >
              <span aria-hidden="true">{i + 1}</span>
              <span className="sr-only">{`${STEP_TITLE[s]}${s === step ? ", current step" : i < index ? ", done" : ""}`}</span>
            </span>
          </li>
        ))}
      </ol>

      {!underAge && data.missing.length > 0 && (
        <section aria-labelledby="still-needed" className="rounded-grove-control border border-border bg-surface-subtle px-4 py-3 text-sm">
          <h2 id="still-needed" className="font-medium">
            Still needed before you can apply for jobs
          </h2>
          <ul className="mt-1 list-disc pl-5 text-muted-foreground">
            {data.missing.map((m) => (
              <li key={m}>{ONBOARDING_ITEM_LABELS[m]}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">You can use the rest of PacketPulse as soon as you reach your dashboard.</p>
        </section>
      )}

      {underAge && <UnderAgeStop onBack={() => setUnderAge(false)} />}

      {!underAge && step === "choice" && (
        <ChoiceStep
          current={data.candidateType}
          onSaved={(s) => {
            refresh(s);
            advance();
          }}
        />
      )}
      {!underAge && step === "about" && (
        <AboutStep
          data={data}
          onUnderAge={() => setUnderAge(true)}
          onBack={back}
          onSaved={(s) => {
            refresh(s);
            advance();
          }}
        />
      )}
      {!underAge && step === "work" && (
        <WorkStep
          data={data}
          onBack={back}
          onSaved={(s) => {
            refresh(s);
            advance();
          }}
        />
      )}
      {!underAge && step === "skills" && (
        <SkillsStep data={data} taxonomy={taxonomy} initialSkills={initialSkills} onBack={back} onSkillsSaved={() => void status.refetch()} onContinue={advance} />
      )}
      {!underAge && step === "contact" && (
        <ContactStep
          data={data}
          onBack={back}
          onSaved={(s) => {
            refresh(s);
            advance();
          }}
        />
      )}
      {!underAge && step === "resume" && <ResumeStep busy={complete.isPending} onBack={back} onFinish={() => complete.mutate()} />}
      {finishError && (
        <p role="alert" className="text-sm text-destructive">
          {finishError}
        </p>
      )}
    </div>
  );
}

function StepButtons({ onBack, submitLabel, pending }: { onBack?: () => void; submitLabel: string; pending: boolean }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row-reverse">
      <button type="submit" disabled={pending} className={cn(buttonVariants({ variant: "gradient" }), "w-full sm:w-auto")}>
        {pending ? "Saving…" : submitLabel}
      </button>
      {onBack && (
        <button type="button" onClick={onBack} disabled={pending} className={cn(buttonVariants({ variant: "secondary" }), "w-full sm:mr-auto sm:w-auto")}>
          Back
        </button>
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

function ChoiceStep({ current, onSaved }: { current: CandidateType | null; onSaved: (s: OnboardingStatus) => void }) {
  const [value, setValue] = useState<CandidateType | null>(current);
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: onboardingClientApi.save,
    onSuccess: onSaved,
    onError: (err) => setError(err instanceof ApiError ? ((err.body as { message?: string } | null)?.message ?? "We could not save your choice") : "We could not save your choice"),
  });
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!value) return setError("Choose Fresher or Experienced to continue");
        setError("");
        save.mutate({ candidateType: value });
      }}
    >
      <p className="text-sm text-muted-foreground">This decides which details we ask for next. You can change it later in your profile.</p>
      <CandidateTypeChoice
        value={value}
        onChange={(v) => {
          setValue(v);
          setError("");
        }}
        error={error}
      />
      <StepButtons submitLabel="Continue" pending={save.isPending} />
    </form>
  );
}

function AboutStep({ data, onUnderAge, onBack, onSaved }: { data: OnboardingStatus; onUnderAge: () => void; onBack: () => void; onSaved: (s: OnboardingStatus) => void }) {
  const form = useDetailsForm(AboutSchema, data);
  const { register, handleSubmit, setError, watch, formState: { errors } } = form;
  const save = useMutation({
    mutationFn: onboardingClientApi.save,
    onSuccess: onSaved,
    onError: (err) => {
      const message = err instanceof ApiError ? JSON.stringify(err.body) : "";
      if (message.includes(UNDER_AGE_MESSAGE)) return onUnderAge();
      applyServerFormError(setError, err, ["dateOfBirth", "yearsOfExperience", "domain", "domainOther"], "We could not save this step");
    },
  });
  return (
    <form
      onSubmit={handleSubmit(
        (v) => {
          const out = v as unknown as z.output<typeof AboutSchema>;
          save.mutate({ dateOfBirth: out.dateOfBirth, yearsOfExperience: out.yearsOfExperience, domain: out.domain, ...(out.domain === "other" ? { domainOther: out.domainOther } : {}) });
        },
        (invalid) => {
          // PRD-004: a date that makes the member under 18 stops here; nothing is sent or saved.
          if (invalid.dateOfBirth?.message === UNDER_AGE_MESSAGE || isUnderAge(watch("dateOfBirth"))) onUnderAge();
        },
      )}
      noValidate
      className="flex flex-col gap-4"
    >
      <AboutFields register={register} errors={errors} domain={watch("domain")} />
      {errors.root && <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>}
      <StepButtons onBack={onBack} submitLabel="Continue" pending={save.isPending} />
    </form>
  );
}

function WorkStep({ data, onBack, onSaved }: { data: OnboardingStatus; onBack: () => void; onSaved: (s: OnboardingStatus) => void }) {
  const experienced = data.candidateType === "experienced";
  const form = useDetailsForm(workSchema(experienced), data);
  const { register, handleSubmit, setError, formState: { errors } } = form;
  const save = useMutation({
    mutationFn: onboardingClientApi.save,
    onSuccess: onSaved,
    onError: (err) => applyServerFormError(setError, err, ["targetRole", "careerGoals", "currentCompany", "currentCtc", "noticePeriodDays"], "We could not save this step"),
  });
  return (
    <form
      onSubmit={handleSubmit((v) => {
        const out = v as unknown as Record<string, string | number>;
        const body: SaveOnboardingInput = { targetRole: out.targetRole as string, careerGoals: out.careerGoals as string };
        if (experienced) Object.assign(body, { currentCompany: out.currentCompany, currentCtc: out.currentCtc, noticePeriodDays: out.noticePeriodDays });
        save.mutate(body);
      })}
      noValidate
      className="flex flex-col gap-4"
    >
      {data.candidateType && <p className="text-sm text-muted-foreground">You chose {CANDIDATE_TYPE_LABELS[data.candidateType]}.</p>}
      <WorkFields register={register} errors={errors} experienced={experienced} />
      {errors.root && <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>}
      <StepButtons onBack={onBack} submitLabel="Continue" pending={save.isPending} />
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
}: {
  data: OnboardingStatus;
  taxonomy: Skill[];
  initialSkills: MemberSkill[];
  onBack: () => void;
  onSkillsSaved: () => void;
  onContinue: () => void;
}) {
  const hasSkill = data.values.skillCount > 0;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">Pick at least one skill and press Save skills. They are shown as self declared until you add evidence.</p>
      <h2 className="sr-only">Choose your skills</h2>
      <SkillPicker taxonomy={taxonomy} initial={initialSkills} onSaved={onSkillsSaved} />
      <p role="status" className={cn("text-sm", hasSkill ? "text-success" : "text-muted-foreground")}>
        {hasSkill ? `${data.values.skillCount} skill${data.values.skillCount === 1 ? "" : "s"} saved.` : "No skill saved yet."}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <button type="button" onClick={onContinue} disabled={!hasSkill} className={cn(buttonVariants({ variant: "gradient" }), "w-full sm:w-auto")}>
          Continue
        </button>
        <button type="button" onClick={onBack} className={cn(buttonVariants({ variant: "secondary" }), "w-full sm:mr-auto sm:w-auto")}>
          Back
        </button>
      </div>
    </div>
  );
}

function ContactStep({ data, onBack, onSaved }: { data: OnboardingStatus; onBack: () => void; onSaved: (s: OnboardingStatus) => void }) {
  const form = useDetailsForm(ContactSchema, data);
  const { register, handleSubmit, setError, formState: { errors } } = form;
  const save = useMutation({
    mutationFn: onboardingClientApi.save,
    onSuccess: onSaved,
    onError: (err) => applyServerFormError(setError, err, ["linkedin", "whatsappNumber"], "We could not save these details"),
  });
  return (
    <form
      onSubmit={handleSubmit((v) => {
        const out = v as unknown as z.output<typeof ContactSchema>;
        save.mutate({ linkedin: out.linkedin, whatsappNumber: out.whatsappNumber });
      })}
      noValidate
      className="flex flex-col gap-4"
    >
      <ContactFields register={register} errors={errors} />
      {errors.root && <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>}
      <StepButtons onBack={onBack} submitLabel="Continue" pending={save.isPending} />
    </form>
  );
}

// WF-001 "reviews the parsed resume". Nothing is saved from a resume until the member accepts it
// (PRD-007), and nothing here is required: no resume, or a file we could not read, falls back to
// the details already entered by hand.
function ResumeStep({ busy, onBack, onFinish }: { busy: boolean; onBack: () => void; onFinish: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        This step is optional. Upload a resume and review what we read from it, or skip it: if we cannot read your file you can enter your details yourself in your profile.
        Nothing is added to your profile until you accept it.
      </p>
      <ResumeCentre />
      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <button type="button" onClick={onFinish} disabled={busy} className={cn(buttonVariants({ variant: "gradient" }), "w-full sm:w-auto")}>
          {busy ? "Finishing…" : "Finish and go to my dashboard"}
        </button>
        <button type="button" onClick={onBack} disabled={busy} className={cn(buttonVariants({ variant: "secondary" }), "w-full sm:mr-auto sm:w-auto")}>
          Back
        </button>
      </div>
    </div>
  );
}
