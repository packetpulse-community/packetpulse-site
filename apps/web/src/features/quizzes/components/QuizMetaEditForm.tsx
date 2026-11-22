"use client";

import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { UpdateQuizSchema } from "@packetpulse/types";
import { quizzesClientApi, type QuizForAuthoring } from "../api/quizzes.api";
import { toLocalInputValue } from "../api/attempt-timer";
import { categoriesClientApi } from "@/features/categories/api/categories.api";
import { ApiError } from "@/shared/api/http-client";
import { Button } from "@/shared/ui/primitives/Button";
import { QuizPolicyFields } from "./QuizPolicyFields";

const inputClass = "w-full rounded-grove-control border border-input bg-background px-3 py-2 text-sm";

type QuizMetaFormValues = z.infer<typeof UpdateQuizSchema>;

function errorMessage(err: unknown, fallback: string) {
  return err instanceof ApiError ? ((err.body as { message?: string })?.message ?? fallback) : fallback;
}

export function QuizMetaEditForm({ quiz }: { quiz: QuizForAuthoring }) {
  const router = useRouter();

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<QuizMetaFormValues>({
    resolver: zodResolver(UpdateQuizSchema),
    defaultValues: {
      title: quiz.title,
      description: quiz.description,
      categoryId: quiz.category.id,
      passingScorePct: quiz.passingScorePct,
      timeLimitSeconds: quiz.timeLimitSeconds ?? undefined,
      maxAttempts: quiz.maxAttempts,
      attemptWindowDays: quiz.attemptWindowDays,
      retakeGapSeconds: quiz.retakeGapSeconds,
      validityMonths: quiz.validityMonths,
      questionsPerAttempt: quiz.questionsPerAttempt,
      level: quiz.level ?? "beginner",
      visibility: quiz.visibility,
      // datetime-local needs a local string; setValueAs turns it back into a Date on submit.
      expiresAt: toLocalInputValue(quiz.expiresAt) as unknown as Date,
      isPublished: quiz.isPublished,
    },
  });

  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: categoriesClientApi.list });

  const mutation = useMutation({
    mutationFn: (dto: QuizMetaFormValues) => quizzesClientApi.updateQuiz(quiz.id, dto),
    onSuccess: () => {
      toast.success("Quiz updated");
      router.refresh();
    },
    onError: (err) => setError("root", { message: errorMessage(err, "Could not save quiz") }),
  });

  return (
    <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="rounded-grove-card border border-border bg-surface text-text flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="title" className="text-sm font-medium">Title</label>
        <input id="title" className={inputClass} {...register("title")} />
        {errors.title && <p className="text-sm text-danger">{errors.title.message}</p>}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="description" className="text-sm font-medium">Description</label>
        <textarea id="description" rows={3} className={inputClass} {...register("description")} />
        {errors.description && <p className="text-sm text-danger">{errors.description.message}</p>}
      </div>

      <div className="flex flex-col gap-1 sm:max-w-xs">
        <label htmlFor="categoryId" className="text-sm font-medium">
          Category
        </label>
        <select id="categoryId" className={inputClass} {...register("categoryId")}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <QuizPolicyFields control={control} register={register} errors={errors} />

      <p className="text-xs text-text-secondary" data-testid="quiz-version">
        Assessment version {quiz.version}. It goes up when the pass mark, level, category, time limit or questions per attempt change.
      </p>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" {...register("isPublished")} />
        Published
      </label>

      {errors.root && <p className="text-sm text-danger">{errors.root.message}</p>}

      <Button type="submit" variant="gradient" className="w-fit" disabled={isSubmitting || mutation.isPending}>
        {mutation.isPending ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}
