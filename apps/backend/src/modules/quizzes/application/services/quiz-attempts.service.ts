import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import {
  HONESTY_STATEMENT_VERSION,
  type AttemptResult,
  type AttemptTopicScore,
  type AttemptView,
  type QuizAttemptBlockReason,
  type QuizAttemptStatus,
} from "@packetpulse/types";
import { Prisma, type Quiz, type QuizAttempt } from "@prisma/client";
import { randomBytes, randomInt } from "node:crypto";
import { PrismaService } from "../../../../prisma/prisma.service";
import { SaveQuizAnswerDto, StartQuizAttemptDto, SubmitQuizAttemptDto } from "../dto/quizzes.dto";
import { NotificationsService } from "../../../notifications";

// Network and clock slack allowed on top of the deadline before a submission is refused.
export const SUBMIT_GRACE_MS = 5_000;
const DAY_MS = 24 * 60 * 60 * 1000;

type QuizPolicy = Pick<Quiz, "maxAttempts" | "attemptWindowDays" | "retakeGapSeconds" | "expiresAt" | "archivedAt">;
type AttemptRow = Pick<QuizAttempt, "id" | "status" | "startedAt" | "submittedAt" | "deadlineAt" | "passed">;

// Adds calendar months in UTC, clamping the day (31 Jan + 1 month = 28/29 Feb).
export function addMonths(from: Date, months: number): Date {
  const d = new Date(from.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d;
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const tmp = a[i]!;
    a[i] = a[j]!;
    a[j] = tmp;
  }
  return a;
}

@Injectable()
export class QuizAttemptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  // Starts an attempt, or resumes the one already running (so a reload or a second tab
  // can never burn an extra attempt, and the deadline stays the one fixed at the start).
  // The count, gap and expiry checks run under a per-(user, quiz) advisory lock so two
  // parallel requests cannot both slip under the cap.
  async start(quizId: string, userId: string, dto: StartQuizAttemptDto = {}) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quiz-attempt:${userId}:${quizId}`}))`;
      const quiz = await tx.quiz.findUnique({ where: { id: quizId }, include: { questions: { select: { id: true } } } });
      if (!quiz || !quiz.isPublished || quiz.archivedAt) throw new NotFoundException("Quiz not found");

      const now = new Date();
      await this.expireStale(tx, quizId, userId, now);
      const attempts = await tx.quizAttempt.findMany({ where: { quizId, userId }, orderBy: { startedAt: "desc" } });

      // serverNow lets the screen run a countdown against the server's clock, not its own.
      const running = attempts.find((a) => a.status === "in_progress");
      if (running) return { ...running, serverNow: now.toISOString() };

      const block = this.blockFor(quiz, attempts, now);
      if (block) throw new ConflictException(this.blockMessage(block.reason, block.nextAttemptAt));

      // Honesty (Document 1 section 10.2): accepted before every new attempt, and recorded.
      if (dto.honestyAccepted !== true) throw new BadRequestException("Accept the honesty statement before you start.");

      // A new draw from the pool, in a fresh random order, fixed for this attempt.
      const ids = shuffle(quiz.questions.map((q) => q.id));
      const questionIds = quiz.questionsPerAttempt ? ids.slice(0, quiz.questionsPerAttempt) : ids;

      // Extra time an Admin approved and that has not been used yet is added to this attempt.
      const grants = quiz.timeLimitSeconds
        ? await tx.quizExtraTimeGrant.findMany({ where: { quizId, userId, attemptId: null } })
        : [];
      const extraSeconds = grants.reduce((sum, g) => sum + g.extraSeconds, 0);

      const created = await tx.quizAttempt.create({
        data: {
          quizId,
          userId,
          startedAt: now,
          deadlineAt: quiz.timeLimitSeconds ? new Date(now.getTime() + (quiz.timeLimitSeconds + extraSeconds) * 1000) : null,
          quizVersion: quiz.version,
          level: quiz.level,
          questionIds,
          honestyAcceptedAt: now,
          honestyVersion: HONESTY_STATEMENT_VERSION,
          extraSeconds,
        },
      });
      if (grants.length > 0) {
        await tx.quizExtraTimeGrant.updateMany({ where: { id: { in: grants.map((g) => g.id) } }, data: { attemptId: created.id } });
      }
      return { ...created, serverNow: now.toISOString() };
    });
  }

  async listMine(quizId: string, userId: string) {
    const quiz = await this.prisma.quiz.findUnique({ where: { id: quizId } });
    if (!quiz) throw new NotFoundException("Quiz not found");
    const now = new Date();
    await this.expireStale(this.prisma, quizId, userId, now);
    const attempts = await this.prisma.quizAttempt.findMany({
      where: { quizId, userId },
      orderBy: { startedAt: "desc" },
      include: { certificate: true },
    });
    return { attempts, status: this.statusFor(quiz, attempts, now) };
  }

  // The attempt as the screen needs it to show or resume it: the questions drawn for it (never
  // with the answer key), what was saved so far, and the server's clock. A finished attempt
  // returns its result instead of its questions.
  async getAttempt(quizId: string, attemptId: string, userId: string): Promise<AttemptView> {
    const attempt = await this.ownAttempt(quizId, attemptId, userId);
    const now = new Date();
    await this.expireStale(this.prisma, quizId, userId, now);
    const fresh = await this.prisma.quizAttempt.findUniqueOrThrow({ where: { id: attemptId } });
    const base = {
      id: fresh.id,
      quizId,
      status: fresh.status,
      startedAt: fresh.startedAt.toISOString(),
      deadlineAt: fresh.deadlineAt?.toISOString() ?? null,
      serverNow: now.toISOString(),
      extraSeconds: attempt.extraSeconds,
    };
    if (fresh.status !== "in_progress") {
      return { ...base, questions: [], answers: [], result: fresh.status === "submitted" ? await this.resultFor(fresh.id) : null };
    }
    const questions = await this.questionsFor(fresh);
    const saved = await this.prisma.quizAttemptAnswer.findMany({ where: { attemptId } });
    return {
      ...base,
      questions: questions.map((q) => ({
        id: q.id,
        questionText: q.questionText,
        questionType: q.questionType,
        options: q.options.map((o) => ({ id: o.id, optionText: o.optionText })),
      })),
      answers: saved.map((a) => ({ questionId: a.questionId, selectedOptionIds: a.selectedOptionIds, flagged: a.flagged, revision: a.revision })),
      result: null,
    };
  }

  // The questions an attempt asks, in the order drawn. Attempts that began before the pool
  // existed (no stored list) ask every question in the author's order, as they always did.
  private async questionsFor(attempt: Pick<QuizAttempt, "quizId" | "questionIds">) {
    const include = { options: { orderBy: { position: "asc" as const } } };
    if (attempt.questionIds.length === 0) {
      return this.prisma.quizQuestion.findMany({ where: { quizId: attempt.quizId }, orderBy: { position: "asc" }, include });
    }
    const rows = await this.prisma.quizQuestion.findMany({ where: { id: { in: attempt.questionIds } }, include });
    const byId = new Map(rows.map((q) => [q.id, q]));
    return attempt.questionIds.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
  }

  // Autosave (API-052): one answer at a time, idempotent (the same save twice leaves the same
  // state; a save older than the stored one, by `revision`, is ignored) and refused once the
  // attempt's own deadline has passed.
  async saveAnswer(quizId: string, attemptId: string, questionId: string, userId: string, dto: SaveQuizAnswerDto) {
    const attempt = await this.ownAttempt(quizId, attemptId, userId);
    const now = new Date();
    if (attempt.status !== "in_progress") {
      throw new ConflictException(attempt.status === "expired" ? "The time for this attempt has ended." : "This attempt was already submitted.");
    }
    if (attempt.deadlineAt && now.getTime() > attempt.deadlineAt.getTime()) {
      await this.prisma.quizAttempt.updateMany({ where: { id: attemptId, status: "in_progress" }, data: { status: "expired" } });
      throw new ConflictException("The time for this attempt has ended, so this answer was not saved.");
    }

    const questions = await this.questionsFor(attempt);
    const question = questions.find((q) => q.id === questionId);
    if (!question) throw new NotFoundException("This question is not part of this attempt");
    const optionIds = new Set(question.options.map((o) => o.id));
    const selected = [...new Set(dto.selectedOptionIds)];
    if (selected.some((id) => !optionIds.has(id))) throw new BadRequestException("An option does not belong to this question");
    if (question.questionType === "single_choice" && selected.length > 1) {
      throw new BadRequestException("This question takes one answer");
    }

    const where = { attemptId_questionId: { attemptId, questionId } };
    const write = async () => {
      const updated = await this.prisma.quizAttemptAnswer.updateMany({
        where: { attemptId, questionId, revision: { lte: dto.revision } },
        data: { selectedOptionIds: selected, ...(dto.flagged === undefined ? {} : { flagged: dto.flagged }), revision: dto.revision, updatedAt: now },
      });
      return updated.count === 1;
    };
    let stored = await write();
    if (!stored) {
      const existing = await this.prisma.quizAttemptAnswer.findUnique({ where });
      if (!existing) {
        try {
          await this.prisma.quizAttemptAnswer.create({
            data: { attemptId, questionId, selectedOptionIds: selected, flagged: dto.flagged ?? false, revision: dto.revision, updatedAt: now },
          });
          stored = true;
        } catch (err) {
          // A parallel save created the row first: apply ours on top of it (still by revision).
          if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== "P2002") throw err;
          stored = await write();
        }
      }
    }
    const row = await this.prisma.quizAttemptAnswer.findUniqueOrThrow({ where });
    return {
      questionId,
      selectedOptionIds: row.selectedOptionIds,
      flagged: row.flagged,
      revision: row.revision,
      // false = a newer save was already stored, so this one changed nothing.
      saved: stored,
      serverNow: now.toISOString(),
    };
  }

  private statusFor(quiz: QuizPolicy, attempts: AttemptRow[], now: Date): QuizAttemptStatus {
    const block = this.blockFor(quiz, attempts, now);
    const running = attempts.find((a) => a.status === "in_progress");
    const used = this.counted(quiz, attempts, now).length;
    return {
      serverNow: now.toISOString(),
      maxAttempts: quiz.maxAttempts,
      attemptsUsed: used,
      attemptsRemaining: quiz.maxAttempts === null ? null : Math.max(0, quiz.maxAttempts - used),
      // A running attempt can always be resumed; otherwise no block means it can start.
      canStart: !!running || !block,
      blockedReason: running ? null : (block?.reason ?? null),
      nextAttemptAt: running ? null : (block?.nextAttemptAt?.toISOString() ?? null),
      quizExpiresAt: quiz.expiresAt?.toISOString() ?? null,
      attemptWindowDays: quiz.attemptWindowDays,
      inProgress: running
        ? { id: running.id, startedAt: running.startedAt.toISOString(), deadlineAt: running.deadlineAt?.toISOString() ?? null }
        : null,
    };
  }

  // The attempts that count against the cap: those started inside the window ("3 per assessment
  // in any 90 days"), or all of them when the quiz has no window (the rule before this existed).
  private counted<T extends Pick<QuizAttempt, "startedAt">>(quiz: Pick<Quiz, "attemptWindowDays">, attempts: T[], now: Date): T[] {
    if (!quiz.attemptWindowDays) return attempts;
    const from = now.getTime() - quiz.attemptWindowDays * DAY_MS;
    return attempts.filter((a) => a.startedAt.getTime() > from);
  }

  // Why a new attempt cannot start right now, or null when it can. Running, submitted and
  // expired attempts all count against the cap, so abandoning an attempt does not give it back.
  // The retake gap runs from the end of an attempt that did not pass ("7 days after a failed
  // attempt"); a pass can be retaken at once, for renewal.
  private blockFor(
    quiz: QuizPolicy,
    attempts: AttemptRow[],
    now: Date,
  ): { reason: QuizAttemptBlockReason; nextAttemptAt: Date | null } | null {
    if (quiz.archivedAt) return { reason: "quiz_archived", nextAttemptAt: null };
    if (quiz.expiresAt && quiz.expiresAt <= now) return { reason: "quiz_expired", nextAttemptAt: null };

    let gapEnds: Date | null = null;
    if (quiz.retakeGapSeconds > 0) {
      const ends = attempts.filter((a) => a.passed !== true).map((a) => (a.submittedAt ?? a.deadlineAt ?? a.startedAt).getTime());
      if (ends.length > 0) {
        const next = new Date(Math.max(...ends) + quiz.retakeGapSeconds * 1000);
        if (next > now) gapEnds = next;
      }
    }

    const inWindow = this.counted(quiz, attempts, now);
    if (quiz.maxAttempts !== null && inWindow.length >= quiz.maxAttempts) {
      // With a window the oldest counted attempt ages out and frees a slot; without one it never does.
      let freesAt: Date | null = null;
      if (quiz.attemptWindowDays) {
        const asc = [...inWindow].sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
        freesAt = new Date(asc[inWindow.length - quiz.maxAttempts]!.startedAt.getTime() + quiz.attemptWindowDays * DAY_MS);
      }
      const next = freesAt && gapEnds ? (freesAt > gapEnds ? freesAt : gapEnds) : freesAt;
      return { reason: "limit_reached", nextAttemptAt: next };
    }
    if (gapEnds) return { reason: "retake_gap", nextAttemptAt: gapEnds };
    return null;
  }

  private blockMessage(reason: QuizAttemptBlockReason, nextAttemptAt: Date | null) {
    switch (reason) {
      case "limit_reached":
        return nextAttemptAt
          ? `You have used all your attempts for now. You can try again after ${nextAttemptAt.toISOString()}.`
          : "You have used all your attempts for this quiz.";
      case "retake_gap":
        return `You can retake this quiz after ${nextAttemptAt?.toISOString() ?? "the waiting period ends"}.`;
      case "quiz_expired":
        return "This quiz has closed and no longer accepts attempts.";
      case "quiz_archived":
        return "This quiz has been retired and no longer accepts attempts.";
    }
  }

  // Attempts left running past their deadline (plus the grace period) are marked expired
  // here, lazily, whenever the user touches the quiz; they keep counting as an attempt.
  private async expireStale(db: Pick<PrismaService, "quizAttempt">, quizId: string, userId: string, now: Date) {
    await db.quizAttempt.updateMany({
      where: { quizId, userId, status: "in_progress", deadlineAt: { lt: new Date(now.getTime() - SUBMIT_GRACE_MS) } },
      data: { status: "expired" },
    });
  }

  private async ownAttempt(quizId: string, attemptId: string, userId: string) {
    const attempt = await this.prisma.quizAttempt.findUnique({ where: { id: attemptId } });
    if (!attempt || attempt.quizId !== quizId) throw new NotFoundException("Attempt not found");
    if (attempt.userId !== userId) throw new ForbiddenException("Not your attempt");
    return attempt;
  }

  // Scores by exact-match of selected vs. correct option ids per question, over the questions
  // this attempt drew. What was autosaved is the answer; answers sent with the submit (older
  // clients) are applied on top. A pass issues a certificate with its validity end. PRD-018:
  // the result records score, level, attempt, date, version and verification outcome, and a
  // pass does not create a verified label (the outcome stays "not requested"; evidence review
  // is a later milestone).
  async submit(quizId: string, attemptId: string, userId: string, dto: SubmitQuizAttemptDto) {
    const attempt = await this.ownAttempt(quizId, attemptId, userId);
    if (attempt.status === "expired") throw new ConflictException("The time limit for this attempt has passed.");
    if (attempt.status !== "in_progress") throw new BadRequestException("Attempt already submitted");

    // Server-side deadline (S-7): the browser timer is only a display. A late submission
    // is rejected, not scored; the attempt is marked expired and still counts.
    if (attempt.deadlineAt && Date.now() > attempt.deadlineAt.getTime() + SUBMIT_GRACE_MS) {
      await this.prisma.quizAttempt.updateMany({ where: { id: attemptId, status: "in_progress" }, data: { status: "expired" } });
      throw new ConflictException("The time limit for this attempt has passed.");
    }

    const quiz = await this.prisma.quiz.findUniqueOrThrow({ where: { id: quizId }, include: { category: { select: { name: true } } } });
    const questions = await this.questionsFor(attempt);
    const saved = new Map((await this.prisma.quizAttemptAnswer.findMany({ where: { attemptId } })).map((a) => [a.questionId, a]));
    const sent = new Map((dto.answers ?? []).map((a) => [a.questionId, a.selectedOptionIds]));

    let earnedPoints = 0;
    let totalPoints = 0;
    const topics = new Map<string, { correct: number; total: number }>();
    const rows: { questionId: string; selectedOptionIds: string[]; isCorrect: boolean; flagged: boolean }[] = [];

    for (const question of questions) {
      totalPoints += question.points;
      const selected = new Set(sent.get(question.id) ?? saved.get(question.id)?.selectedOptionIds ?? []);
      const correct = new Set(question.options.filter((o) => o.isCorrect).map((o) => o.id));
      const isCorrect = selected.size === correct.size && [...selected].every((id) => correct.has(id));
      if (isCorrect) earnedPoints += question.points;
      const topic = question.topic?.trim() || quiz.category.name;
      const t = topics.get(topic) ?? { correct: 0, total: 0 };
      t.total += 1;
      if (isCorrect) t.correct += 1;
      topics.set(topic, t);
      rows.push({ questionId: question.id, selectedOptionIds: [...selected], isCorrect, flagged: saved.get(question.id)?.flagged ?? false });
    }

    const scorePct = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
    // The pass mark that applied when the attempt began is the quiz's current one unless the version moved.
    const passed = scorePct >= quiz.passingScorePct;
    const topicScores: AttemptTopicScore[] = [...topics.entries()]
      .map(([topic, t]) => ({ topic, correct: t.correct, total: t.total, pct: Math.round((t.correct / t.total) * 100) }))
      .sort((a, b) => a.pct - b.pct || a.topic.localeCompare(b.topic));
    // A weak topic is one scored below the pass mark.
    const weakTopics = topicScores.filter((t) => t.pct < quiz.passingScorePct).map((t) => t.topic);

    const submittedAt = new Date();
    const closed = await this.prisma.$transaction(async (tx) => {
      // Claims the attempt: a second submit (double click, second tab) finds it already closed.
      const claim = await tx.quizAttempt.updateMany({
        where: { id: attemptId, status: "in_progress" },
        data: { status: "submitted", submittedAt, scorePct, passed, weakTopics, topicScores: topicScores as unknown as Prisma.InputJsonValue },
      });
      if (claim.count !== 1) return false;
      for (const r of rows) {
        await tx.quizAttemptAnswer.upsert({
          where: { attemptId_questionId: { attemptId, questionId: r.questionId } },
          create: { attemptId, ...r },
          update: { selectedOptionIds: r.selectedOptionIds, isCorrect: r.isCorrect },
        });
      }
      return true;
    });
    if (!closed) throw new BadRequestException("Attempt already submitted");

    let certificate = null;
    if (passed) {
      certificate = await this.prisma.certificate.create({
        data: {
          userId,
          quizId,
          quizAttemptId: attemptId,
          certificateNumber: this.generateCertificateNumber(),
          issuedAt: submittedAt,
          // Validity: 24 months for quizzes made under the Document 1 defaults. Quizzes that
          // predate it have none, so their certificates do not start to expire.
          expiresAt: quiz.validityMonths ? addMonths(submittedAt, quiz.validityMonths) : null,
        },
      });
      await this.notifications.notify(userId, "certificate_issued", {
        quizId,
        quizTitle: quiz.title,
        certificateId: certificate.id,
        certificateNumber: certificate.certificateNumber,
      });
    }

    const updatedAttempt = await this.prisma.quizAttempt.findUniqueOrThrow({ where: { id: attemptId } });
    return { attempt: updatedAttempt, scorePct, passed, certificate, result: await this.resultFor(attemptId) };
  }

  // GET /quizzes/:id/attempts/:attemptId/result
  async getResult(quizId: string, attemptId: string, userId: string) {
    const attempt = await this.ownAttempt(quizId, attemptId, userId);
    if (attempt.status === "in_progress") throw new ConflictException("This attempt is still running.");
    if (attempt.status === "expired") throw new ConflictException("The time for this attempt ended before it was submitted.");
    return this.resultFor(attemptId);
  }

  // The result page. Score, level and weak topics; the correct answers are not revealed.
  private async resultFor(attemptId: string): Promise<AttemptResult> {
    const attempt = await this.prisma.quizAttempt.findUniqueOrThrow({
      where: { id: attemptId },
      include: { certificate: true, quiz: true },
    });
    const all = await this.prisma.quizAttempt.findMany({ where: { quizId: attempt.quizId, userId: attempt.userId }, orderBy: { startedAt: "asc" } });
    const status = this.statusFor(attempt.quiz, all, new Date());
    return {
      attemptId,
      scorePct: attempt.scorePct ?? 0,
      passMarkPct: attempt.quiz.passingScorePct,
      passed: attempt.passed === true,
      level: attempt.level,
      quizVersion: attempt.quizVersion,
      attemptNumber: all.findIndex((a) => a.id === attemptId) + 1,
      submittedAt: (attempt.submittedAt ?? attempt.startedAt).toISOString(),
      weakTopics: attempt.weakTopics,
      topicScores: (attempt.topicScores as AttemptTopicScore[] | null) ?? [],
      verificationOutcome: attempt.verificationOutcome,
      certificate: attempt.certificate
        ? { id: attempt.certificate.id, certificateNumber: attempt.certificate.certificateNumber, expiresAt: attempt.certificate.expiresAt?.toISOString() ?? null }
        : null,
      nextAttemptAt: status.nextAttemptAt,
      attemptsRemaining: status.attemptsRemaining,
    };
  }

  private generateCertificateNumber(): string {
    return `PP-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString("hex").toUpperCase()}`;
  }
}
