import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { ASSESSMENT_RULES, POOL_TOO_SMALL_MESSAGE, poolIsLargeEnough } from "@packetpulse/types";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../../../prisma/prisma.service";
import { paginate, prismaSkip } from "../../../../common/dto/pagination.util";
import { CreateQuizDto, QuizListQueryDto, UpdateQuizDto } from "../dto/quizzes.dto";
import { SUPER_ADMIN_ROLE } from "../../../identity";
import { AdminActivityLogService } from "../../../admin";

const summarySelect = {
  id: true,
  title: true,
  description: true,
  category: { select: { id: true, name: true, slug: true } },
  passingScorePct: true,
  timeLimitSeconds: true,
  maxAttempts: true,
  attemptWindowDays: true,
  retakeGapSeconds: true,
  validityMonths: true,
  questionsPerAttempt: true,
  level: true,
  version: true,
  visibility: true,
  expiresAt: true,
  archivedAt: true,
  isPublished: true,
  createdById: true,
  createdAt: true,
  _count: { select: { questions: true } },
} satisfies Prisma.QuizSelect;

@Injectable()
export class QuizzesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityLog: AdminActivityLogService,
  ) {}

  async list(query: QuizListQueryDto, userId?: string, isAdmin = false) {
    const skip = prismaSkip(query.page, query.limit);
    const where: Prisma.QuizWhereInput = {
      categoryId: query.categoryId,
      // Archived quizzes (retired after issuing certificates) are only listed for admins.
      archivedAt: isAdmin ? undefined : null,
      // Non-owners/non-admins only ever see published quizzes.
      // Unlisted quizzes are reachable by link only: they stay out of the list for everyone but their author and admins.
      OR: isAdmin ? undefined : [{ isPublished: true, visibility: "listed" as const }, { createdById: userId }],
    };

    const [data, total] = await Promise.all([
      this.prisma.quiz.findMany({ where, select: summarySelect, orderBy: { createdAt: "desc" }, skip, take: query.limit }),
      this.prisma.quiz.count({ where }),
    ]);
    return paginate(data, query.page, query.limit, total);
  }

  // The page before an attempt: what the instructions screen shows. The questions are not
  // sent here (the pool would leak to anyone, signed in or not); an attempt gets only the ones
  // drawn for it, from GET /quizzes/:id/attempts/:attemptId.
  async getForTaking(id: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id },
      select: { ...summarySelect, _count: { select: { questions: true } } },
    });
    if (!quiz || !quiz.isPublished || quiz.archivedAt) throw new NotFoundException("Quiz not found");
    const { _count, ...rest } = quiz;
    return { ...rest, questionCount: quiz.questionsPerAttempt ?? _count.questions };
  }

  // Authoring view — includes isCorrect, only for the quiz's creator or an admin.
  async getForAuthoring(id: string, userId: string, roles: string[]) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        questions: { orderBy: { position: "asc" }, include: { options: { orderBy: { position: "asc" } } } },
      },
    });
    if (!quiz) throw new NotFoundException("Quiz not found");
    this.assertOwnerOrAdmin(quiz.createdById, userId, roles);
    return quiz;
  }

  async create(createdById: string, dto: CreateQuizDto) {
    const quiz = await this.prisma.quiz.create({
      data: {
        title: dto.title,
        description: dto.description,
        categoryId: dto.categoryId,
        passingScorePct: dto.passingScorePct,
        timeLimitSeconds: dto.timeLimitSeconds,
        maxAttempts: dto.maxAttempts,
        attemptWindowDays: dto.attemptWindowDays,
        retakeGapSeconds: dto.retakeGapSeconds,
        validityMonths: dto.validityMonths,
        questionsPerAttempt: dto.questionsPerAttempt,
        level: dto.level,
        visibility: dto.visibility,
        expiresAt: dto.expiresAt,
        isPublished: dto.isPublished,
        createdById,
        questions: {
          create: dto.questions.map((q, position) => ({
            questionText: q.questionText,
            questionType: q.questionType,
            points: q.points,
            topic: q.topic ?? null,
            position,
            options: {
              create: q.options.map((o, optionPosition) => ({
                optionText: o.optionText,
                isCorrect: o.isCorrect,
                position: optionPosition,
              })),
            },
          })),
        },
      },
      include: { questions: { include: { options: true } } },
    });
    await this.activityLog.log(createdById, "quiz_created", "quiz", quiz.id, { title: quiz.title });
    return quiz;
  }

  async update(id: string, userId: string, roles: string[], dto: UpdateQuizDto) {
    const quiz = await this.prisma.quiz.findUnique({ where: { id } });
    if (!quiz) throw new NotFoundException("Quiz not found");
    this.assertOwnerOrAdmin(quiz.createdById, userId, roles);

    // Pass mark 60 to 80 (Document 1 section 10.2). A quiz made before the rule may keep a value
    // outside it until it is changed; a new value has to be inside.
    if (
      dto.passingScorePct !== undefined &&
      dto.passingScorePct !== quiz.passingScorePct &&
      (dto.passingScorePct < ASSESSMENT_RULES.passMarkMin || dto.passingScorePct > ASSESSMENT_RULES.passMarkMax)
    ) {
      throw new BadRequestException(`The pass mark must be between ${ASSESSMENT_RULES.passMarkMin}% and ${ASSESSMENT_RULES.passMarkMax}%.`);
    }
    // The pool must be at least twice one attempt, checked against the questions the quiz has.
    const perAttempt = dto.questionsPerAttempt === undefined ? quiz.questionsPerAttempt : dto.questionsPerAttempt;
    if (perAttempt) {
      const pool = await this.prisma.quizQuestion.count({ where: { quizId: id } });
      if (!poolIsLargeEnough(pool, perAttempt)) throw new BadRequestException(POOL_TOO_SMALL_MESSAGE);
    }
    // PRD-017 "version": it moves up when something that decides a result changes, so a result
    // always says which rules it was scored under.
    const changes = (next: unknown, current: unknown) => next !== undefined && next !== current;
    const scoringChanged =
      changes(dto.passingScorePct, quiz.passingScorePct) ||
      changes(dto.categoryId, quiz.categoryId) ||
      changes(dto.level, quiz.level) ||
      changes(dto.timeLimitSeconds, quiz.timeLimitSeconds ?? undefined) ||
      changes(dto.questionsPerAttempt, quiz.questionsPerAttempt);

    const updated = await this.prisma.quiz.update({
      where: { id },
      data: {
        title: dto.title,
        description: dto.description,
        categoryId: dto.categoryId,
        passingScorePct: dto.passingScorePct,
        timeLimitSeconds: dto.timeLimitSeconds,
        maxAttempts: dto.maxAttempts,
        attemptWindowDays: dto.attemptWindowDays,
        retakeGapSeconds: dto.retakeGapSeconds,
        validityMonths: dto.validityMonths,
        questionsPerAttempt: dto.questionsPerAttempt,
        level: dto.level,
        visibility: dto.visibility,
        expiresAt: dto.expiresAt,
        isPublished: dto.isPublished,
        ...(scoringChanged ? { version: { increment: 1 } } : {}),
      },
      select: summarySelect,
    });
    await this.activityLog.log(userId, "quiz_updated", "quiz", id, { title: updated.title });
    return updated;
  }

  async delete(id: string, userId: string, roles: string[]) {
    const quiz = await this.prisma.quiz.findUnique({ where: { id } });
    if (!quiz) throw new NotFoundException("Quiz not found");
    this.assertOwnerOrAdmin(quiz.createdById, userId, roles);
    // Certificate retention (S-9/D-1): a quiz that has issued certificates is never
    // deleted, because the public verifier and the holders' shared links depend on it.
    // It is archived instead (unpublished, closed to new attempts, hidden from lists);
    // the database also refuses the delete (certificates use NO ACTION).
    const certificates = await this.prisma.certificate.count({ where: { quizId: id } });
    if (certificates > 0) {
      await this.prisma.quiz.update({ where: { id }, data: { archivedAt: quiz.archivedAt ?? new Date(), isPublished: false } });
      await this.activityLog.log(userId, "quiz_updated", "quiz", id, { title: quiz.title, archived: true, certificates });
      return { success: true, archived: true };
    }
    await this.prisma.quiz.delete({ where: { id } });
    await this.activityLog.log(userId, "quiz_deleted", "quiz", id, { title: quiz.title });
    return { success: true, archived: false };
  }

  private assertOwnerOrAdmin(ownerId: string, userId: string, roles: string[]) {
    const isOwner = ownerId === userId;
    const isAdmin = roles.includes("admin") || roles.includes(SUPER_ADMIN_ROLE);
    if (!isOwner && !isAdmin) throw new ForbiddenException("You do not own this quiz");
  }
}
