"use client";

import { Controller, type Control, type FieldErrors, type FieldValues, type UseFormRegister } from "react-hook-form";
import { ASSESSMENT_RULES, QUIZ_LEVELS } from "@packetpulse/types";
import { LEVEL_LABELS } from "../api/attempt-logic";

const inputClass = "w-full rounded-grove-control border border-input bg-background px-3 py-2 text-sm";

// The assessment rules an author sets (PRD-017: category, level, version, attempts, pass criteria,
// retake gap, expiry and visibility; values from Document 1 section 10.2). Shared by the create and
// edit forms. Seconds are stored; days and minutes are shown because that is how people think of them.
function ScaledNumber({
  control,
  name,
  label,
  scale,
  min,
  max,
  hint,
  nullable = false,
  error,
}: {
  control: Control<FieldValues>;
  name: string;
  label: string;
  scale: number;
  min: number;
  max?: number;
  hint?: string;
  nullable?: boolean;
  error?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <div className="flex flex-col gap-1">
          <label htmlFor={name} className="text-sm font-medium">
            {label}
          </label>
          <input
            id={name}
            type="number"
            min={min}
            max={max}
            step="any"
            aria-describedby={hint ? `${name}-hint` : undefined}
            className={inputClass}
            value={field.value === null || field.value === undefined || field.value === "" ? "" : Number(field.value) / scale}
            onBlur={field.onBlur}
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === "") field.onChange(nullable ? null : undefined);
              else field.onChange(Math.round(Number(raw) * scale));
            }}
          />
          {hint && (
            <p id={`${name}-hint`} className="text-xs text-text-secondary">
              {hint}
            </p>
          )}
          {error && <p className="text-sm text-danger">{error}</p>}
        </div>
      )}
    />
  );
}

// The two forms have different field types (create and edit), so the shared fields take them loosely.
export function QuizPolicyFields(props: { control: unknown; register: unknown; errors: unknown }) {
  const c = props.control as Control<FieldValues>;
  const register = props.register as UseFormRegister<FieldValues>;
  const errors = props.errors as FieldErrors<FieldValues>;
  const err = (name: string) => (errors[name] as { message?: string } | undefined)?.message;
  return (
    <fieldset className="flex flex-col gap-4 rounded-grove-control border border-border p-4">
      <legend className="px-1 text-sm font-medium">Assessment rules</legend>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="level" className="text-sm font-medium">
            Level
          </label>
          <select id="level" className={inputClass} {...register("level")}>
            {QUIZ_LEVELS.map((l) => (
              <option key={l} value={l}>
                {LEVEL_LABELS[l]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="passingScorePct" className="text-sm font-medium">
            Pass mark (%)
          </label>
          <input
            id="passingScorePct"
            type="number"
            min={ASSESSMENT_RULES.passMarkMin}
            max={ASSESSMENT_RULES.passMarkMax}
            aria-describedby="passingScorePct-hint"
            className={inputClass}
            {...register("passingScorePct")}
          />
          <p id="passingScorePct-hint" className="text-xs text-text-secondary">
            Between {ASSESSMENT_RULES.passMarkMin}% and {ASSESSMENT_RULES.passMarkMax}%. The default is {ASSESSMENT_RULES.passMarkPct}%.
          </p>
          {err("passingScorePct") && <p className="text-sm text-danger">{err("passingScorePct")}</p>}
        </div>
        <ScaledNumber control={c} name="timeLimitSeconds" label="Time limit (minutes)" scale={60} min={1} hint="Blank = no time limit. Shown to members before they start." error={err("timeLimitSeconds")} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <ScaledNumber control={c} name="maxAttempts" label="Attempts allowed" scale={1} min={1} nullable hint={`Blank = unlimited. Default ${ASSESSMENT_RULES.maxAttempts}.`} error={err("maxAttempts")} />
        <ScaledNumber control={c} name="attemptWindowDays" label="Attempts counted over (days)" scale={1} min={1} nullable hint={`Default ${ASSESSMENT_RULES.attemptWindowDays} days. Blank = all time.`} error={err("attemptWindowDays")} />
        <ScaledNumber control={c} name="retakeGapSeconds" label="Wait after a failed attempt (days)" scale={86400} min={0} hint="Default 7 days. 0 = no wait." error={err("retakeGapSeconds")} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <ScaledNumber control={c} name="validityMonths" label="Valid for (months)" scale={1} min={1} nullable hint={`Default ${ASSESSMENT_RULES.validityMonths} months. Blank = never expires. A reminder goes out ${ASSESSMENT_RULES.reminderDaysBeforeExpiry} days before.`} error={err("validityMonths")} />
        <ScaledNumber control={c} name="questionsPerAttempt" label="Questions per attempt" scale={1} min={1} nullable hint="Blank = every question. The pool must be at least twice this number." error={err("questionsPerAttempt")} />
        <div className="flex flex-col gap-1">
          <label htmlFor="visibility" className="text-sm font-medium">
            Visibility
          </label>
          <select id="visibility" className={inputClass} {...register("visibility")}>
            <option value="listed">Listed for members</option>
            <option value="unlisted">Unlisted (link only)</option>
          </select>
        </div>
      </div>
      <div className="flex flex-col gap-1 sm:max-w-xs">
        <label htmlFor="expiresAt" className="text-sm font-medium">
          Closes at (optional)
        </label>
        <input id="expiresAt" type="datetime-local" className={inputClass} {...register("expiresAt", { setValueAs: (v) => (v ? new Date(v) : null) })} />
      </div>
    </fieldset>
  );
}
