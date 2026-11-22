import { z } from "zod";
import { PaginationQuerySchema } from "./common";

// Document 1, section 10.2 (OPEN-05, approved 22 Nov 2026 as the defaults). Every number the
// assessment rules use lives here, so the API, the web form and the tests read one value.
export const ASSESSMENT_RULES = {
  /** "3 per assessment in any 90 days" */
  maxAttempts: 3,
  attemptWindowDays: 90,
  /** "7 days after a failed attempt" */
  retakeGapSeconds: 7 * 24 * 60 * 60,
  /** "70%, adjustable per assessment between 60% and 80%" */
  passMarkPct: 70,
  passMarkMin: 60,
  passMarkMax: 80,
  /** "24 months; renewal by retake or newer evidence; a reminder 60 days before expiry" */
  validityMonths: 24,
  reminderDaysBeforeExpiry: 60,
  /** "Randomized from a pool at least twice the size of one attempt" */
  poolMultiplier: 2,
  /** The timer is announced to assistive technology at 10 minutes and at 1 minute (SCR-034). */
  timerAnnounceAtSeconds: [600, 60] as readonly number[],
} as const;

/** The honesty statement shown before an attempt (Document 1 section 10.2, Honesty). */
export const HONESTY_STATEMENT =
  "I will answer these questions on my own, without outside help, and I will not share the questions.";
export const HONESTY_STATEMENT_VERSION = "2026-11";

export const QUIZ_LEVELS = ["beginner", "intermediate", "advanced"] as const;
export const QuizLevelSchema = z.enum(QUIZ_LEVELS);
export type QuizLevel = z.infer<typeof QuizLevelSchema>;

export const QUIZ_VISIBILITIES = ["listed", "unlisted"] as const;
export const QuizVisibilitySchema = z.enum(QUIZ_VISIBILITIES);
export type QuizVisibility = z.infer<typeof QuizVisibilitySchema>;

export const QuizQuestionOptionInputSchema = z.object({
  optionText: z.string().min(1).max(500),
  isCorrect: z.boolean().default(false),
});

export const QuizQuestionInputSchema = z.object({
  questionText: z.string().min(1).max(1000),
  questionType: z.enum(["single_choice", "multi_choice"]),
  points: z.coerce.number().int().min(1).default(1),
  // The topic a wrong answer counts against in the result's weak topics. Blank = the quiz's category.
  topic: z.string().trim().min(1).max(100).nullish(),
  options: z.array(QuizQuestionOptionInputSchema).min(2).max(10),
});

// The pool must be at least twice the size of one attempt (Document 1 section 10.2).
export function poolIsLargeEnough(poolSize: number, perAttempt: number | null | undefined): boolean {
  return !perAttempt || poolSize >= perAttempt * ASSESSMENT_RULES.poolMultiplier;
}
export const POOL_TOO_SMALL_MESSAGE = "The question pool must be at least twice the number of questions in one attempt.";

const quizFields = {
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(5000),
  categoryId: z.string().uuid(),
  level: QuizLevelSchema.default("beginner"),
  visibility: QuizVisibilitySchema.default("listed"),
  passingScorePct: z.coerce.number().int().min(ASSESSMENT_RULES.passMarkMin).max(ASSESSMENT_RULES.passMarkMax).default(ASSESSMENT_RULES.passMarkPct),
  timeLimitSeconds: z.coerce.number().int().min(1).optional(),
  // null = unlimited attempts.
  maxAttempts: z.coerce.number().int().min(1).max(100).nullable().default(ASSESSMENT_RULES.maxAttempts),
  // The window the attempt cap counts over; null = all time.
  attemptWindowDays: z.coerce.number().int().min(1).max(3650).nullable().default(ASSESSMENT_RULES.attemptWindowDays),
  retakeGapSeconds: z.coerce.number().int().min(0).max(31_536_000).default(ASSESSMENT_RULES.retakeGapSeconds),
  // How long a pass stays valid; null = it does not expire.
  validityMonths: z.coerce.number().int().min(1).max(120).nullable().default(ASSESSMENT_RULES.validityMonths),
  // How many questions one attempt draws from the pool; null = every question.
  questionsPerAttempt: z.coerce.number().int().min(1).max(100).nullable().optional(),
  expiresAt: z.coerce.date().nullable().optional(),
  isPublished: z.boolean().default(false),
};

export const CreateQuizSchema = z
  .object({ ...quizFields, questions: z.array(QuizQuestionInputSchema).min(1).max(100) })
  .refine((q) => poolIsLargeEnough(q.questions.length, q.questionsPerAttempt), {
    path: ["questionsPerAttempt"],
    message: POOL_TOO_SMALL_MESSAGE,
  });
export type CreateQuizDto = z.infer<typeof CreateQuizSchema>;

export const QuizListQuerySchema = PaginationQuerySchema.extend({
  categoryId: z.string().uuid().optional(),
});
export type QuizListQuery = z.infer<typeof QuizListQuerySchema>;

// A quiz made before the 60 to 80 rule may sit outside it; the server accepts an unchanged value
// and holds any new value to the range, so the schema here only bounds it to a percentage.
export const UpdateQuizSchema = z
  .object(quizFields)
  .extend({ passingScorePct: z.coerce.number().int().min(1).max(100) })
  .partial();
export type UpdateQuizDto = z.infer<typeof UpdateQuizSchema>;

export const SubmitQuizAnswerSchema = z.object({
  questionId: z.string().uuid(),
  selectedOptionIds: z.array(z.string().uuid()),
});

// Answers are saved as the member goes (autosave); the list here is optional and only fills in
// anything the last save missed.
export const SubmitQuizAttemptSchema = z.object({
  answers: z.array(SubmitQuizAnswerSchema).optional(),
});
export type SubmitQuizAttemptDto = z.infer<typeof SubmitQuizAttemptSchema>;

// What the attempt screen (SCR-034) needs, all computed by the server so the browser
// never decides on its own whether a start is allowed or how long is left.
export type QuizAttemptBlockReason = "limit_reached" | "retake_gap" | "quiz_expired" | "quiz_archived";

export interface QuizAttemptStatus {
  serverNow: string;
  maxAttempts: number | null;
  attemptsUsed: number;
  attemptsRemaining: number | null;
  canStart: boolean;
  blockedReason: QuizAttemptBlockReason | null;
  nextAttemptAt: string | null;
  quizExpiresAt: string | null;
  /** The window the attempt cap counts over, in days; null = all time. */
  attemptWindowDays: number | null;
  inProgress: { id: string; startedAt: string; deadlineAt: string | null } | null;
}

// POST /quizzes/:id/attempts. A new attempt needs the honesty statement accepted; resuming the
// running one does not ask again.
export const StartQuizAttemptSchema = z.object({ honestyAccepted: z.boolean().optional() }).default({});
export type StartQuizAttemptDto = z.infer<typeof StartQuizAttemptSchema>;

// PUT /quizzes/:id/attempts/:attemptId/answers/:questionId (autosave, idempotent). `revision` is
// the browser's own counter: a save with a lower number than the stored one is ignored.
export const SaveQuizAnswerSchema = z.object({
  selectedOptionIds: z.array(z.string().uuid()).max(10),
  flagged: z.boolean().optional(),
  revision: z.coerce.number().int().min(0).max(1_000_000).default(0),
});
export type SaveQuizAnswerDto = z.infer<typeof SaveQuizAnswerSchema>;

// POST /quizzes/:id/extra-time (Admin): extra time for one member, approved with a reason.
export const EXTRA_TIME_MAX_SECONDS = 4 * 60 * 60;
export const GrantExtraTimeSchema = z.object({
  userId: z.string().uuid(),
  extraSeconds: z.coerce.number().int().min(60).max(EXTRA_TIME_MAX_SECONDS),
  reason: z.string().trim().min(10).max(500),
});
export type GrantExtraTimeDto = z.infer<typeof GrantExtraTimeSchema>;

// One question as the attempt screen gets it: never with the answer key.
export interface AttemptQuestion {
  id: string;
  questionText: string;
  questionType: "single_choice" | "multi_choice";
  options: { id: string; optionText: string }[];
}

export interface AttemptSavedAnswer {
  questionId: string;
  selectedOptionIds: string[];
  flagged: boolean;
  revision: number;
}

export interface AttemptTopicScore {
  topic: string;
  correct: number;
  total: number;
  pct: number;
}

// The result (SCR-034 result page). Correct answers are not revealed (Document 1 section 10.2).
export interface AttemptResult {
  attemptId: string;
  scorePct: number;
  passMarkPct: number;
  passed: boolean;
  level: QuizLevel | null;
  quizVersion: number;
  attemptNumber: number;
  submittedAt: string;
  weakTopics: string[];
  topicScores: AttemptTopicScore[];
  verificationOutcome: "not_requested" | "pending_review" | "verified" | "declined";
  certificate: { id: string; certificateNumber: string; expiresAt: string | null } | null;
  nextAttemptAt: string | null;
  attemptsRemaining: number | null;
}

// GET /quizzes/:id/attempts/:attemptId: what the screen needs to show or resume an attempt.
export interface AttemptView {
  id: string;
  quizId: string;
  status: "in_progress" | "submitted" | "expired";
  startedAt: string;
  deadlineAt: string | null;
  serverNow: string;
  extraSeconds: number;
  questions: AttemptQuestion[];
  answers: AttemptSavedAnswer[];
  result: AttemptResult | null;
}
