"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { AttemptQuestion, AttemptResult, AttemptView, QuizAttemptStatus } from "@packetpulse/types";
import { ApiError } from "@/shared/api/http-client";
import { Alert } from "@/shared/ui/primitives/Alert";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { Stepper } from "@/shared/ui/stepper";
import { useLeaveGuard } from "@/shared/hooks/useLeaveGuard";
import { cn } from "@/shared/utils/cn";
import { quizzesClientApi } from "../api/quizzes.api";
import type { QuizForTaking } from "../api/quizzes.api";
import { ATTEMPT_STEPS, phaseIndex, type AnswerMap, type AttemptPhase } from "../api/attempt-logic";
import { clockOffsetMs } from "../api/attempt-timer";
import { useAttemptAutosave } from "../api/useAttemptAutosave";
import { AttemptInstructions } from "./AttemptInstructions";
import { AttemptQuestionView } from "./AttemptQuestionView";
import { AttemptResultPage } from "./AttemptResultPage";
import { AttemptReviewPage } from "./AttemptReviewPage";
import { AttemptTimer } from "./AttemptTimer";

function errorMessage(err: unknown, fallback: string) {
  return err instanceof ApiError ? ((err.body as { message?: string })?.message ?? fallback) : fallback;
}

function toAnswerMap(view: AttemptView): AnswerMap {
  const map: AnswerMap = {};
  for (const a of view.answers) map[a.questionId] = { selected: a.selectedOptionIds, flagged: a.flagged, revision: a.revision };
  return map;
}

interface Running {
  id: string;
  deadlineAt: string | null;
  offsetMs: number;
}

// SCR-034 Assessment attempt: instructions, question view, review, result (Document 3). One
// flow, one state: Back and the navigator never lose an answer, every answer is saved to the
// server as it is given, and a reload resumes the running attempt with the time that is left
// (the page hands the resumed attempt in as `initial`). The server owns the deadline, the
// attempt count and the retake gap; this screen only shows them.
export function QuizAttempt({ quiz, status, initial }: { quiz: QuizForTaking; status: QuizAttemptStatus; initial: AttemptView | null }) {
  const router = useRouter();
  const [phase, setPhase] = useState<AttemptPhase>(initial && initial.status === "in_progress" ? "questions" : "instructions");
  const [running, setRunning] = useState<Running | null>(() =>
    initial && initial.status === "in_progress"
      ? { id: initial.id, deadlineAt: initial.deadlineAt, offsetMs: clockOffsetMs(initial.serverNow, Date.now()) }
      : null,
  );
  const [questions, setQuestions] = useState<AttemptQuestion[]>(initial?.questions ?? []);
  const [answers, setAnswers] = useState<AnswerMap>(() => (initial ? toAnswerMap(initial) : {}));
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [timeUp, setTimeUp] = useState(false);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const autosave = useAttemptAutosave({
    quizId: quiz.id,
    attemptId: running?.id ?? null,
    answers,
    onClosed: () => setTimeUp(true),
  });
  const { markChanged } = autosave;
  // Work is recoverable (DES-012): warn only while a save has not reached the server.
  const { skipNextGuard } = useLeaveGuard(
    phase !== "instructions" && phase !== "result" && (autosave.state === "error" || autosave.state === "saving"),
    "Some of your answers are not saved yet. Leave anyway?",
  );

  useEffect(() => {
    if (phase === "review") document.getElementById("review-heading")?.focus();
  }, [phase]);

  async function start(honestyAccepted: boolean) {
    setStarting(true);
    setError(null);
    try {
      const started = await quizzesClientApi.startAttempt(quiz.id, honestyAccepted);
      const view = await quizzesClientApi.getAttempt(quiz.id, started.id);
      setRunning({ id: started.id, deadlineAt: started.deadlineAt, offsetMs: clockOffsetMs(started.serverNow, Date.now()) });
      setQuestions(view.questions);
      setAnswers(toAnswerMap(view));
      setIndex(0);
      setTimeUp(false);
      setPhase("questions");
    } catch (err) {
      setError(errorMessage(err, "Could not start the assessment. Try again."));
      router.refresh(); // pick up the server's attempt count and block reason
    } finally {
      setStarting(false);
    }
  }

  const change = useCallback(
    (questionId: string, patch: (a: { selected: string[]; flagged: boolean }) => { selected: string[]; flagged: boolean }) => {
      setAnswers((prev) => {
        const current = prev[questionId] ?? { selected: [], flagged: false, revision: 0 };
        const next = patch(current);
        return { ...prev, [questionId]: { ...next, revision: current.revision + 1 } };
      });
      // markChanged reads the latest state when it flushes, after React has applied the update.
      markChanged(questionId);
    },
    [markChanged],
  );

  function toggleOption(questionId: string, optionId: string, single: boolean) {
    change(questionId, (a) => ({
      ...a,
      selected: single ? [optionId] : a.selected.includes(optionId) ? a.selected.filter((id) => id !== optionId) : [...a.selected, optionId],
    }));
  }
  function toggleFlag(questionId: string) {
    change(questionId, (a) => ({ ...a, flagged: !a.flagged }));
  }

  async function goToReview() {
    setError(null);
    await autosave.flush();
    setPhase("review");
  }

  async function leave() {
    const saved = await autosave.flush();
    if (!saved) {
      setError("Your latest answers are not saved yet. Check your connection and try again.");
      return;
    }
    skipNextGuard();
    toast.success("Your answers are saved. You can continue until the time runs out.");
    router.push("/quizzes");
  }

  async function submit() {
    if (!running) return;
    setSubmitting(true);
    setError(null);
    try {
      // Everything must be on the server first: the server scores what it has saved.
      if (!(await autosave.flush())) {
        setError("Your latest answers are not saved yet. Check your connection and submit again.");
        return;
      }
      const res = await quizzesClientApi.submitAttempt(quiz.id, running.id);
      skipNextGuard();
      setResult(res.result);
      setPhase("result");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setTimeUp(true);
      setError(errorMessage(err, "Could not submit. Try again."));
    } finally {
      setSubmitting(false);
    }
  }

  const stepper = <Stepper steps={[...ATTEMPT_STEPS]} current={phaseIndex(phase)} />;

  if (timeUp && phase !== "result") {
    return (
      <div className="flex flex-col gap-4">
        {stepper}
        <Alert variant="grove-danger" data-testid="time-up">
          <p className="font-medium">Time is up</p>
          <p className="text-small">
            The time for this attempt has ended, so it can no longer be submitted. It still counts towards your attempts. Answers you saved are kept on the server but are not scored.
          </p>
          <button
            type="button"
            onClick={() => {
              setRunning(null);
              setTimeUp(false);
              setPhase("instructions");
              router.refresh();
            }}
            className={cn(buttonVariants({ variant: "outline" }), "mt-3 min-h-10 [@media(pointer:coarse)]:min-h-11")}
          >
            Back to instructions
          </button>
        </Alert>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {stepper}

      {running?.deadlineAt && phase !== "instructions" && phase !== "result" && (
        <div className="sticky top-2 z-10 flex justify-end">
          <AttemptTimer deadlineAt={running.deadlineAt} offsetMs={running.offsetMs} onExpire={() => setTimeUp(true)} />
        </div>
      )}

      {phase === "instructions" && <AttemptInstructions quiz={quiz} status={status} onStart={start} starting={starting} error={error} />}

      {phase === "questions" && questions.length > 0 && (
        <>
          <AttemptQuestionView
            questions={questions}
            answers={answers}
            index={index}
            onGo={(i) => setIndex(Math.min(Math.max(i, 0), questions.length - 1))}
            onToggleOption={toggleOption}
            onToggleFlag={toggleFlag}
            onReview={goToReview}
            saveState={autosave.state}
            onLeave={leave}
          />
          {error && <Alert variant="grove-danger">{error}</Alert>}
          <div className="flex justify-end">
            <button type="button" onClick={goToReview} className="min-h-10 rounded-grove-control px-2 text-small text-primary-text underline underline-offset-4 [@media(pointer:coarse)]:min-h-11">
              Go to review
            </button>
          </div>
        </>
      )}

      {phase === "review" && (
        <>
          <AttemptReviewPage
            questions={questions}
            answers={answers}
            onGoTo={(i) => {
              setIndex(i);
              setPhase("questions");
            }}
            onSubmit={submit}
            submitting={submitting}
            error={error}
          />
        </>
      )}

      {phase === "result" && result && <AttemptResultPage result={result} />}
    </div>
  );
}
