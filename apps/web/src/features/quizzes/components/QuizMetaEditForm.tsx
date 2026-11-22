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

const inputClass = "w-full rounded-grove-control border border-input bg-background px-3 py-2 text-sm";

type QuizMetaFormValues = z.infer<typeof UpdateQuizSchema>;

function errorMessage(err: unknown, fallback: string) {
  return err instanceof ApiError ? ((err.body as { message?: string })?.message ?? fallback) : fallback;
}

export function QuizMetaEditForm({ quiz }: { quiz: QuizForAuthoring }) {
  const router = useRouter();

  const {
    register,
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
      retakeGapSeconds: quiz.retakeGapSeconds,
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
        <label className="text-sm font-medium">Title</label>
        <input className={inputClass} {...register("title")} />
        {errors.title && <p className="text-sm text-danger">{errors.title.message}</p>}
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium">Description</label>
        <textarea rows={3} className={inputClass} {...register("description")} />
        {errors.description && <p className="text-sm text-danger">{errors.description.message}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">Category</label>
          <select className={inputClass} {...register("categoryId")}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">Passing score (%)</label>
          <input type="number" min={1} max={100} className={inputClass} {...register("passingScorePct")} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">Time limit (seconds)</label>
          <input
            type="number"
            min={1}
            className={inputClass}
            {...register("timeLimitSeconds", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="maxAttempts" className="text-sm font-medium">
            Max attempts per member (blank = unlimited)
          </label>
          <input
            id="maxAttempts"
            type="number"
            min={1}
            className={inputClass}
            {...register("maxAttempts", { setValueAs: (v) => (v === "" || v == null ? null : Number(v)) })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="retakeGapSeconds" className="text-sm font-medium">
            Wait between attempts (seconds)
          </label>
          <input
            id="retakeGapSeconds"
            type="number"
            min={0}
            className={inputClass}
            {...register("retakeGapSeconds", { setValueAs: (v) => (v === "" || v == null ? 0 : Number(v)) })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="expiresAt" className="text-sm font-medium">
            Closes at (optional)
          </label>
          <input
            id="expiresAt"
            type="datetime-local"
            className={inputClass}
            {...register("expiresAt", { setValueAs: (v) => (v ? new Date(v) : null) })}
          />
        </div>
      </div>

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
