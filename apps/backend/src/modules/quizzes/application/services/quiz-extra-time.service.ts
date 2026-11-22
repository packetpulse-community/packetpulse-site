import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../../../prisma/prisma.service";
import { AdminActivityLogService } from "../../../admin";
import { SUPER_ADMIN_ROLE } from "../../../identity";
import { GrantExtraTimeDto } from "../dto/quizzes.dto";

// Accessibility (Document 1 section 10.2): "Extra time on request, approved by an Admin". An Admin
// grants it to one member for one quiz, with a reason, and the grant is written to the audit log in
// the same transaction. It is added to the member's running attempt, or to the next one they start.
@Injectable()
export class QuizExtraTimeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityLog: AdminActivityLogService,
  ) {}

  async grant(quizId: string, actorId: string, roles: string[], dto: GrantExtraTimeDto) {
    if (!roles.includes("admin") && !roles.includes(SUPER_ADMIN_ROLE)) {
      throw new ForbiddenException("Only an Admin can approve extra time");
    }
    const quiz = await this.prisma.quiz.findUnique({ where: { id: quizId }, select: { id: true, title: true, timeLimitSeconds: true } });
    if (!quiz) throw new NotFoundException("Quiz not found");
    if (!quiz.timeLimitSeconds) throw new BadRequestException("This quiz has no time limit, so extra time does not apply.");
    const member = await this.prisma.user.findUnique({ where: { id: dto.userId }, select: { id: true } });
    if (!member) throw new NotFoundException("Member not found");

    return this.prisma.$transaction(async (tx) => {
      // Same lock as starting an attempt, so a grant cannot slip in between "no running attempt" and its creation.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quiz-attempt:${dto.userId}:${quizId}`}))`;
      const running = await tx.quizAttempt.findFirst({ where: { quizId, userId: dto.userId, status: "in_progress" } });
      const grant = await tx.quizExtraTimeGrant.create({
        data: { quizId, userId: dto.userId, grantedById: actorId, extraSeconds: dto.extraSeconds, reason: dto.reason, attemptId: running?.id ?? null },
      });
      if (running) {
        await tx.quizAttempt.update({
          where: { id: running.id },
          data: {
            extraSeconds: { increment: dto.extraSeconds },
            ...(running.deadlineAt ? { deadlineAt: new Date(running.deadlineAt.getTime() + dto.extraSeconds * 1000) } : {}),
          },
        });
      }
      await this.activityLog.log(
        actorId,
        "quiz_extra_time_granted",
        "quiz",
        quizId,
        { memberId: dto.userId, extraSeconds: dto.extraSeconds, grantId: grant.id, appliedToAttemptId: running?.id ?? null, title: quiz.title },
        dto.reason,
        tx,
      );
      return { id: grant.id, quizId, userId: dto.userId, extraSeconds: dto.extraSeconds, appliedToAttemptId: running?.id ?? null };
    });
  }
}
