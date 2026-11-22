"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/shared/api/http-client";
import { quizzesClientApi } from "./quizzes.api";
import type { AnswerMap, SaveState } from "./attempt-logic";

const DEBOUNCE_MS = 250;
const RETRY_MS = 4000;

// Autosave (SCR-034: "Autosave every answer"). Every change is kept in `answers` at once and sent
// to the server as one PUT per question. A save that fails is retried until it works, the screen
// says so in words, and the leave guard warns while anything is unsaved. The server refuses saves
// after the deadline (409): `onClosed` then shows the time-up screen.
export function useAttemptAutosave(opts: {
  quizId: string;
  attemptId: string | null;
  answers: AnswerMap;
  onClosed: () => void;
}) {
  const { quizId, attemptId, onClosed } = opts;
  const latest = useRef<AnswerMap>(opts.answers);
  latest.current = opts.answers;
  const dirty = useRef(new Set<string>());
  const running = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closed = useRef(onClosed);
  closed.current = onClosed;
  const [state, setState] = useState<SaveState>("idle");

  const flush = useCallback(async (): Promise<boolean> => {
    if (!attemptId) return true;
    if (running.current) return running.current;
    const run = (async () => {
      if (timer.current) clearTimeout(timer.current);
      while (dirty.current.size > 0) {
        setState("saving");
        const [questionId] = dirty.current;
        const a = latest.current[questionId!];
        if (!a) {
          dirty.current.delete(questionId!);
          continue;
        }
        try {
          await quizzesClientApi.saveAnswer(quizId, attemptId, questionId!, { selectedOptionIds: a.selected, flagged: a.flagged, revision: a.revision });
          // Another change to the same question while this one was in flight keeps it dirty.
          if (latest.current[questionId!]?.revision === a.revision) dirty.current.delete(questionId!);
        } catch (err) {
          if (err instanceof ApiError && (err.status === 409 || err.status === 403 || err.status === 404)) {
            dirty.current.clear();
            closed.current();
            setState("error");
            return false;
          }
          setState("error");
          timer.current = setTimeout(() => void flush(), RETRY_MS);
          return false;
        }
      }
      setState("saved");
      return true;
    })();
    running.current = run;
    try {
      return await run;
    } finally {
      running.current = null;
    }
  }, [quizId, attemptId]);

  const markChanged = useCallback(
    (questionId: string) => {
      dirty.current.add(questionId);
      setState("saving");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), DEBOUNCE_MS);
    },
    [flush],
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return { state, markChanged, flush, hasUnsaved: () => dirty.current.size > 0 };
}
