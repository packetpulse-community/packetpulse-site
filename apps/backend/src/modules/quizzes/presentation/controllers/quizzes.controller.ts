import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { QuizzesService } from "../../application/services/quizzes.service";
import { QuizAttemptsService } from "../../application/services/quiz-attempts.service";
import { QuizExtraTimeService } from "../../application/services/quiz-extra-time.service";
import { CertificatesService } from "../../application/services/certificates.service";
import {
  CreateQuizDto,
  GrantExtraTimeDto,
  QuizListQueryDto,
  SaveQuizAnswerDto,
  StartQuizAttemptDto,
  SubmitQuizAttemptDto,
  UpdateQuizDto,
} from "../../application/dto/quizzes.dto";
import { Public, CurrentUser, RequirePermission, PERMISSIONS, SUPER_ADMIN_ROLE } from "../../../identity";
import type { AccessTokenPayload } from "../../../identity";
import { RequireFeature } from "../../../feature-flags/require-feature.decorator";

const WRITE_STANDARD = { default: { limit: 100, ttl: 900_000 } };
// Autosave sends one small request per answer, so it gets a wider limit than other writes.
const AUTOSAVE = { default: { limit: 1500, ttl: 900_000 } };

function isAdminRoles(roles: string[]) {
  return roles.includes("admin") || roles.includes(SUPER_ADMIN_ROLE);
}

@Controller("quizzes")
export class QuizzesController {
  constructor(
    private readonly quizzes: QuizzesService,
    private readonly attempts: QuizAttemptsService,
    private readonly certificates: CertificatesService,
    private readonly extraTime: QuizExtraTimeService,
  ) {}

  @Public()
  @Get()
  list(@Query() query: QuizListQueryDto, @CurrentUser() user?: AccessTokenPayload) {
    return this.quizzes.list(query, user?.sub, !!user && isAdminRoles(user.roles));
  }

  // Static "certificates/*" routes registered before the ":id" catch-all below,
  // otherwise Nest would match "certificates" itself as an :id value.
  @Get("certificates/mine")
  myCertificates(@CurrentUser() user: AccessTokenPayload) {
    return this.certificates.listMine(user.sub);
  }

  @Public()
  @Get("certificates/verify/:certificateNumber")
  verifyCertificate(@Param("certificateNumber") certificateNumber: string) {
    return this.certificates.verify(certificateNumber);
  }

  // Authoring is gated by the shared permission check like every other route. Admins
  // hold quizzes:author in the seeded matrix and super_admin bypasses RolesGuard, so
  // no admin special case is needed here. Editing and deleting additionally require
  // owning the quiz (or being an admin) — enforced in QuizzesService.
  @Throttle(WRITE_STANDARD)
  @RequirePermission(PERMISSIONS.QUIZZES_AUTHOR)
  @Post()
  create(@CurrentUser() user: AccessTokenPayload, @Body() dto: CreateQuizDto) {
    return this.quizzes.create(user.sub, dto);
  }

  @Public()
  @Get(":id")
  getForTaking(@Param("id") id: string) {
    return this.quizzes.getForTaking(id);
  }

  @RequirePermission(PERMISSIONS.QUIZZES_AUTHOR)
  @Get(":id/edit")
  getForAuthoring(@Param("id") id: string, @CurrentUser() user: AccessTokenPayload) {
    return this.quizzes.getForAuthoring(id, user.sub, user.roles);
  }

  @Throttle(WRITE_STANDARD)
  @RequirePermission(PERMISSIONS.QUIZZES_AUTHOR)
  @Put(":id")
  update(@Param("id") id: string, @CurrentUser() user: AccessTokenPayload, @Body() dto: UpdateQuizDto) {
    return this.quizzes.update(id, user.sub, user.roles, dto);
  }

  @Throttle(WRITE_STANDARD)
  @RequirePermission(PERMISSIONS.QUIZZES_AUTHOR)
  @Delete(":id")
  @HttpCode(200)
  delete(@Param("id") id: string, @CurrentUser() user: AccessTokenPayload) {
    return this.quizzes.delete(id, user.sub, user.roles);
  }

  @Throttle(WRITE_STANDARD)
  @RequirePermission(PERMISSIONS.QUIZZES_ATTEMPT)
  @RequireFeature("quizzes.attempts", "Starting a quiz attempt")
  @Post(":id/attempts")
  startAttempt(@Param("id") id: string, @CurrentUser() user: AccessTokenPayload, @Body() dto: StartQuizAttemptDto) {
    return this.attempts.start(id, user.sub, dto);
  }

  @Get(":id/attempts/mine")
  listMyAttempts(@Param("id") id: string, @CurrentUser() user: AccessTokenPayload) {
    return this.attempts.listMine(id, user.sub);
  }

  @Get(":id/attempts/:attemptId")
  getAttempt(@Param("id") id: string, @Param("attemptId") attemptId: string, @CurrentUser() user: AccessTokenPayload) {
    return this.attempts.getAttempt(id, attemptId, user.sub);
  }

  @Get(":id/attempts/:attemptId/result")
  getResult(@Param("id") id: string, @Param("attemptId") attemptId: string, @CurrentUser() user: AccessTokenPayload) {
    return this.attempts.getResult(id, attemptId, user.sub);
  }

  // Autosave (API-052): one answer, idempotent, refused after the attempt's deadline.
  @Throttle(AUTOSAVE)
  @Put(":id/attempts/:attemptId/answers/:questionId")
  saveAnswer(
    @Param("id") id: string,
    @Param("attemptId") attemptId: string,
    @Param("questionId") questionId: string,
    @CurrentUser() user: AccessTokenPayload,
    @Body() dto: SaveQuizAnswerDto,
  ) {
    return this.attempts.saveAnswer(id, attemptId, questionId, user.sub, dto);
  }

  @Throttle(WRITE_STANDARD)
  @Post(":id/attempts/:attemptId/submit")
  submitAttempt(
    @Param("id") id: string,
    @Param("attemptId") attemptId: string,
    @CurrentUser() user: AccessTokenPayload,
    @Body() dto: SubmitQuizAttemptDto,
  ) {
    return this.attempts.submit(id, attemptId, user.sub, dto);
  }

  // Accessibility: extra time on request, approved by an Admin (reason required, audited).
  @Throttle(WRITE_STANDARD)
  @RequirePermission(PERMISSIONS.QUIZZES_AUTHOR)
  @Post(":id/extra-time")
  grantExtraTime(@Param("id") id: string, @CurrentUser() user: AccessTokenPayload, @Body() dto: GrantExtraTimeDto) {
    return this.extraTime.grant(id, user.sub, user.roles, dto);
  }
}
