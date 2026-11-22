import { apiFetch, apiFetchClient } from "@/shared/api/http-client";
import type { Paginated } from "@/features/blogs/api/blogs.api";
import type {
  AttemptResult,
  AttemptView,
  CreateQuizDto,
  GrantExtraTimeDto,
  QuizAttemptStatus,
  QuizLevel,
  QuizVisibility,
  UpdateQuizDto,
} from "@packetpulse/types";

export interface CategoryRef {
  id: string;
  name: string;
  slug: string;
}

export interface QuizSummary {
  id: string;
  title: string;
  description: string;
  category: CategoryRef;
  passingScorePct: number;
  timeLimitSeconds: number | null;
  maxAttempts: number | null;
  attemptWindowDays: number | null;
  retakeGapSeconds: number;
  validityMonths: number | null;
  questionsPerAttempt: number | null;
  level: QuizLevel | null;
  version: number;
  visibility: QuizVisibility;
  expiresAt: string | null;
  archivedAt: string | null;
  isPublished: boolean;
  _count: { questions: number };
}

export interface QuizOption {
  id: string;
  optionText: string;
  position: number;
}

export interface QuizQuestion {
  id: string;
  questionText: string;
  questionType: "single_choice" | "multi_choice";
  position: number;
  points: number;
  options: QuizOption[];
}

// The instructions page needs the rules and how many questions an attempt asks, never the questions
// themselves: those come with an attempt (GET /quizzes/:id/attempts/:attemptId).
export interface QuizForTaking extends Omit<QuizSummary, "_count"> {
  questionCount: number;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  status: "in_progress" | "submitted" | "expired";
  scorePct: number | null;
  passed: boolean | null;
  deadlineAt: string | null;
}

// The start response also carries the server's clock so the countdown can follow it.
export interface StartedAttempt extends QuizAttempt {
  startedAt: string;
  serverNow: string;
}

export interface MyAttempts {
  attempts: QuizAttemptWithCertificate[];
  status: QuizAttemptStatus;
}

export interface SubmitResult {
  attempt: QuizAttempt;
  scorePct: number;
  passed: boolean;
  certificate: { id: string; certificateNumber: string } | null;
  result: AttemptResult;
}

export interface SavedAnswer {
  questionId: string;
  selectedOptionIds: string[];
  flagged: boolean;
  revision: number;
  saved: boolean;
}

export interface Certificate {
  id: string;
  certificateNumber: string;
  issuedAt: string;
  pdfUrl: string | null;
  expiresAt: string | null;
  quiz: { id: string; title: string; category: CategoryRef };
}

export interface CertificateVerification {
  certificateNumber: string;
  issuedAt: string;
  expiresAt: string | null;
  expired: boolean;
  quiz: { title: string };
  user: { firstName: string; lastName: string };
}

// Raw Prisma projection (question/option isCorrect included) — only reachable by
// the quiz's owner or an admin (service-level assertOwnerOrAdmin); the taking view
// (QuizForTaking) deliberately strips isCorrect, this authoring view doesn't.
export interface QuizAuthoringOption {
  id: string;
  optionText: string;
  position: number;
  isCorrect: boolean;
}

export interface QuizAuthoringQuestion {
  id: string;
  questionText: string;
  questionType: "single_choice" | "multi_choice";
  position: number;
  points: number;
  topic: string | null;
  options: QuizAuthoringOption[];
}

export interface QuizForAuthoring extends Omit<QuizSummary, "_count"> {
  questions: QuizAuthoringQuestion[];
}

export interface QuizAttemptWithCertificate extends QuizAttempt {
  startedAt: string;
  submittedAt: string | null;
  certificate: { id: string; certificateNumber: string } | null;
}

export const quizzesServerApi = {
  list: (cookieHeader: string, query = "") => apiFetch<Paginated<QuizSummary>>(`/quizzes${query}`, { cookieHeader }),
  getForTaking: (id: string, cookieHeader: string) => apiFetch<QuizForTaking>(`/quizzes/${id}`, { cookieHeader }),
  // No route-level permission decorator — ownership enforced inside the service
  // via assertOwnerOrAdmin, so a non-owner/non-admin gets a 403 from this call
  // rather than being blocked client-side.
  getForAuthoring: (id: string, cookieHeader: string) =>
    apiFetch<QuizForAuthoring>(`/quizzes/${id}/edit`, { cookieHeader }),
  myCertificates: (cookieHeader: string) => apiFetch<Certificate[]>("/quizzes/certificates/mine", { cookieHeader }),
  verifyCertificate: (certificateNumber: string, cookieHeader = "") =>
    apiFetch<CertificateVerification>(`/quizzes/certificates/verify/${certificateNumber}`, { cookieHeader }),
  getAttempt: (quizId: string, attemptId: string, cookieHeader: string) =>
    apiFetch<AttemptView>(`/quizzes/${quizId}/attempts/${attemptId}`, { cookieHeader }),
  myAttempts: (quizId: string, cookieHeader: string) =>
    apiFetch<MyAttempts>(`/quizzes/${quizId}/attempts/mine`, { cookieHeader }),
};

export const quizzesClientApi = {
  // A new attempt needs the honesty statement accepted; resuming the running one does not.
  startAttempt: (quizId: string, honestyAccepted: boolean) =>
    apiFetchClient<StartedAttempt>(`/quizzes/${quizId}/attempts`, { method: "POST", body: JSON.stringify({ honestyAccepted }) }),
  getAttempt: (quizId: string, attemptId: string) => apiFetchClient<AttemptView>(`/quizzes/${quizId}/attempts/${attemptId}`),
  // Autosave: one answer at a time. `revision` only ever goes up, so an old save cannot win.
  saveAnswer: (quizId: string, attemptId: string, questionId: string, body: { selectedOptionIds: string[]; flagged?: boolean; revision: number }) =>
    apiFetchClient<SavedAnswer>(`/quizzes/${quizId}/attempts/${attemptId}/answers/${questionId}`, { method: "PUT", body: JSON.stringify(body) }),
  // The answers are already saved on the server; the submit sends none.
  submitAttempt: (quizId: string, attemptId: string) =>
    apiFetchClient<SubmitResult>(`/quizzes/${quizId}/attempts/${attemptId}/submit`, { method: "POST", body: JSON.stringify({}) }),
  grantExtraTime: (quizId: string, dto: GrantExtraTimeDto) =>
    apiFetchClient<{ id: string; extraSeconds: number; appliedToAttemptId: string | null }>(`/quizzes/${quizId}/extra-time`, {
      method: "POST",
      body: JSON.stringify(dto),
    }),
  createQuiz: (dto: CreateQuizDto) => apiFetchClient<QuizForAuthoring>("/quizzes", { method: "POST", body: JSON.stringify(dto) }),
  updateQuiz: (id: string, dto: UpdateQuizDto) =>
    apiFetchClient<QuizSummary>(`/quizzes/${id}`, { method: "PUT", body: JSON.stringify(dto) }),
  deleteQuiz: (id: string) => apiFetchClient<{ success: boolean; archived: boolean }>(`/quizzes/${id}`, { method: "DELETE" }),
};
