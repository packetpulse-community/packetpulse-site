"use client";

import { useEffect } from "react";
import { useForm, useFieldArray, type Control, type UseFormRegister } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { ASSESSMENT_RULES, CreateQuizSchema, type CreateQuizDto } from "@packetpulse/types";
import { cn } from "@/shared/utils/cn";
import { Button, buttonVariants } from "@/shared/ui/primitives/Button";
import { quizzesClientApi } from "../api/quizzes.api";
import { categoriesClientApi } from "@/features/categories/api/categories.api";
import { ApiError } from "@/shared/api/http-client";
import { QuizPolicyFields } from "./QuizPolicyFields";

const inputClass = "rounded-grove-control border border-input bg-background px-3 py-2";

function errorMessage(err: unknown, fallback: string) {
  return err instanceof ApiError ? ((err.body as { message?: string })?.message ?? fallback) : fallback;
}

function QuestionOptions({
  control,
  register,
  questionIndex,
}: {
  control: Control<CreateQuizDto>;
  register: UseFormRegister<CreateQuizDto>;
  questionIndex: number;
}) {
  const { fields, append, remove } = useFieldArray({ control, name: `questions.${questionIndex}.options` });

  return (
    <div className="flex flex-col gap-2 pl-4">
      {fields.map((field, optionIndex) => (
        <div key={field.id} className="flex items-center gap-2">
          <input
            type="checkbox"
            aria-label={`Option ${optionIndex + 1} is correct`}
            {...register(`questions.${questionIndex}.options.${optionIndex}.isCorrect`)}
          />
          <input
            placeholder="Option text"
            aria-label={`Option ${optionIndex + 1} text`}
            className={cn(inputClass, "flex-1")}
            {...register(`questions.${questionIndex}.options.${optionIndex}.optionText`)}
          />
          <Button type="button" variant="glass" size="sm" aria-label={`Remove option ${optionIndex + 1}`} onClick={() => remove(optionIndex)} disabled={fields.length <= 2}>
            Remove
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="glass"
        size="sm"
        className="w-fit"
        onClick={() => append({ optionText: "", isCorrect: false })}
      >
        Add option
      </Button>
    </div>
  );
}

export function QuizBuilder() {
  const router = useRouter();
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: categoriesClientApi.list });

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateQuizDto>({
    resolver: zodResolver(CreateQuizSchema),
    defaultValues: {
      // Document 1 section 10.2 defaults (approved 22 Nov 2026).
      passingScorePct: ASSESSMENT_RULES.passMarkPct,
      maxAttempts: ASSESSMENT_RULES.maxAttempts,
      attemptWindowDays: ASSESSMENT_RULES.attemptWindowDays,
      retakeGapSeconds: ASSESSMENT_RULES.retakeGapSeconds,
      validityMonths: ASSESSMENT_RULES.validityMonths,
      questionsPerAttempt: null,
      level: "beginner",
      visibility: "listed",
      isPublished: false,
      questions: [{ questionText: "", questionType: "single_choice", points: 1, options: [{ optionText: "", isCorrect: false }, { optionText: "", isCorrect: false }] }],
    },
  });

  // categories load asynchronously, after the form's initial defaultValues are
  // set, so categoryId can't be defaulted up front — seed it once the list arrives.
  useEffect(() => {
    const first = categories[0];
    if (first) setValue("categoryId", first.id);
  }, [categories, setValue]);

  const { fields: questionFields, append: appendQuestion, remove: removeQuestion } = useFieldArray({
    control,
    name: "questions",
  });

  const mutation = useMutation({
    mutationFn: quizzesClientApi.createQuiz,
    onSuccess: (quiz) => router.push(`/quizzes/${quiz.id}`),
    onError: (err) => setError("root", { message: errorMessage(err, "Could not create quiz") }),
  });

  return (
    <form onSubmit={handleSubmit((dto) => mutation.mutate(dto))} className="flex flex-col gap-6">
      <div className="rounded-grove-card border border-border bg-surface text-text flex flex-col gap-4 p-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="title" className="text-sm font-medium">
            Title
          </label>
          <input id="title" className={inputClass} {...register("title")} />
          {errors.title && <p className="text-sm text-danger">{errors.title.message}</p>}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="description" className="text-sm font-medium">
            Description
          </label>
          <textarea id="description" rows={3} className={inputClass} {...register("description")} />
          {errors.description && <p className="text-sm text-danger">{errors.description.message}</p>}
        </div>

        <div className="flex flex-col gap-1 sm:max-w-xs">
          <label htmlFor="category" className="text-sm font-medium">
            Category
          </label>
          <select id="category" className={inputClass} {...register("categoryId")}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <QuizPolicyFields control={control} register={register} errors={errors} />

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register("isPublished")} />
          Publish immediately
        </label>
      </div>

      {questionFields.map((field, questionIndex) => (
        <fieldset key={field.id} className="rounded-grove-card border border-border bg-surface text-text flex flex-col gap-3 p-4">
          <legend className="px-1 font-medium">Question {questionIndex + 1}</legend>

          <input
            placeholder="Question text"
            aria-label={`Question ${questionIndex + 1} text`}
            className={inputClass}
            {...register(`questions.${questionIndex}.questionText`)}
          />
          {errors.questions?.[questionIndex]?.questionText && (
            <p className="text-sm text-danger">{errors.questions[questionIndex]?.questionText?.message}</p>
          )}

          <div className="flex flex-wrap gap-4">
            <select aria-label={`Question ${questionIndex + 1} type`} className={inputClass} {...register(`questions.${questionIndex}.questionType`)}>
              <option value="single_choice">Single choice</option>
              <option value="multi_choice">Multiple choice</option>
            </select>
            <input
              placeholder="Topic (optional)"
              aria-label={`Question ${questionIndex + 1} topic`}
              className={cn(inputClass, "w-48")}
              {...register(`questions.${questionIndex}.topic`, { setValueAs: (v) => (v ? v : null) })}
            />
            <input
              type="number"
              min={1}
              placeholder="Points"
              aria-label={`Question ${questionIndex + 1} points`}
              className={cn(inputClass, "w-24")}
              {...register(`questions.${questionIndex}.points`)}
            />
          </div>

          <QuestionOptions control={control} register={register} questionIndex={questionIndex} />

          <Button
            type="button"
            variant="glass"
            size="sm"
            className="w-fit"
            aria-label={`Remove question ${questionIndex + 1}`}
            onClick={() => removeQuestion(questionIndex)}
            disabled={questionFields.length <= 1}
          >
            Remove question
          </Button>
        </fieldset>
      ))}

      <Button
        type="button"
        variant="glass"
        className="w-fit"
        onClick={() =>
          appendQuestion({
            questionText: "",
            questionType: "single_choice",
            points: 1,
            options: [
              { optionText: "", isCorrect: false },
              { optionText: "", isCorrect: false },
            ],
          })
        }
      >
        Add question
      </Button>

      <p className="text-small text-text-secondary">
        {questionFields.length} questions in the pool. If you set questions per attempt, the pool must be at least twice that number.
      </p>
      {errors.questionsPerAttempt && <p className="text-sm text-danger">{errors.questionsPerAttempt.message}</p>}
      {errors.root && <p className="text-sm text-danger">{errors.root.message}</p>}

      <button type="submit" disabled={isSubmitting || mutation.isPending} className={cn(buttonVariants({ variant: "gradient" }), "w-fit")}>
        {mutation.isPending ? "Creating…" : "Create quiz"}
      </button>
    </form>
  );
}
