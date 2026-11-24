import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser from "cookie-parser";
import request from "supertest";
import { ASSESSMENT_RULES, CreateQuizSchema } from "@packetpulse/types";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";
import { addMonths } from "../src/modules/quizzes/application/services/quiz-attempts.service";
import { CertificateExpiryService } from "../src/modules/quizzes/application/services/certificate-expiry.service";
import { acceptedConsents } from "./helpers/consents";

// TASK-032 / PRD-017, PRD-018 / API-052 / DB-012 / TEST-049: the assessment engine, with the values
// of Document 1 section 10.2 asserted as written.
const DAY = 24 * 60 * 60 * 1000;
const HONEST = { honestyAccepted: true };

describe("Assessment engine (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const PASSWORD = "Passw0rd!2345";
  const EMAILS = { taker: "ae-taker@example.com", admin: "ae-admin@example.com", other: "ae-other@example.com" };
  const quizIds: string[] = [];
  let categoryId: string;
  let adminId: string;
  let takerId: string;
  type Agent = ReturnType<typeof request.agent>;
  let taker: Agent;
  let admin: Agent;
  let other: Agent;

  async function login(email: string, role?: string): Promise<Agent> {
    await request(app.getHttpServer())
      .post("/api/auth/register")
      .send({ firstName: "Ae", lastName: "Test", email, password: PASSWORD, ageConfirmed: true, consents: await acceptedConsents(prisma) })
      .expect(201);
    await prisma.user.update({
      where: { email },
      data: { isApproved: true, emailVerified: true, ...(role ? { roles: { create: [{ role: { connect: { name: role } } }] } } : {}) },
    });
    const agent = request.agent(app.getHttpServer());
    await agent.post("/api/auth/login").send({ email, password: PASSWORD }).expect(200);
    return agent;
  }

  // Creates a quiz through the API as the admin. `n` questions; option 0 is the right one.
  function quizBody(over: Record<string, unknown> = {}, n = 6) {
    return {
      title: "AE quiz",
      description: "x",
      categoryId,
      isPublished: true,
      questions: Array.from({ length: n }, (_, i) => ({
        questionText: `Q${i}`,
        questionType: "single_choice",
        topic: i % 2 === 0 ? "Routing" : "Switching",
        options: [{ optionText: "right", isCorrect: true }, { optionText: "wrong" }],
      })),
      ...over,
    };
  }
  async function makeQuiz(over: Record<string, unknown> = {}, n = 6) {
    const res = await admin.post("/api/quizzes").send(quizBody(over, n)).expect(201);
    quizIds.push(res.body.id);
    return res.body.id as string;
  }
  // The questions of a quiz with their option ids, for answering.
  async function pool(quizId: string) {
    return prisma.quizQuestion.findMany({ where: { quizId }, include: { options: { orderBy: { position: "asc" } } }, orderBy: { position: "asc" } });
  }
  const start = (quizId: string, who: Agent = taker) => who.post(`/api/quizzes/${quizId}/attempts`).send(HONEST);
  async function finishAttempt(quizId: string, right: boolean) {
    const a = await start(quizId).expect(201);
    const view = await taker.get(`/api/quizzes/${quizId}/attempts/${a.body.id}`).expect(200);
    const rows = await pool(quizId);
    for (const q of view.body.questions as { id: string }[]) {
      const row = rows.find((r) => r.id === q.id)!;
      await taker.put(`/api/quizzes/${quizId}/attempts/${a.body.id}/answers/${q.id}`).send({ selectedOptionIds: [row.options[right ? 0 : 1].id], revision: 1 }).expect(200);
    }
    const res = await taker.post(`/api/quizzes/${quizId}/attempts/${a.body.id}/submit`).send({}).expect(201);
    return { attemptId: a.body.id as string, res };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix("api");
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.user.deleteMany({ where: { email: { in: Object.values(EMAILS) } } });
    taker = await login(EMAILS.taker);
    other = await login(EMAILS.other);
    admin = await login(EMAILS.admin, "admin");
    adminId = (await prisma.user.findUniqueOrThrow({ where: { email: EMAILS.admin } })).id;
    takerId = (await prisma.user.findUniqueOrThrow({ where: { email: EMAILS.taker } })).id;
    categoryId = (await prisma.category.findFirstOrThrow()).id;
  });

  afterAll(async () => {
    await prisma.certificate.deleteMany({ where: { quizId: { in: quizIds } } });
    await prisma.quiz.deleteMany({ where: { id: { in: quizIds } } });
    await prisma.user.deleteMany({ where: { email: { in: Object.values(EMAILS) } } });
    await app.close();
  });

  describe("the Document 1 section 10.2 values", () => {
    it("holds the approved numbers", () => {
      expect(ASSESSMENT_RULES).toMatchObject({
        maxAttempts: 3,
        attemptWindowDays: 90,
        retakeGapSeconds: 7 * 86400,
        passMarkPct: 70,
        passMarkMin: 60,
        passMarkMax: 80,
        validityMonths: 24,
        reminderDaysBeforeExpiry: 60,
        poolMultiplier: 2,
      });
      expect(ASSESSMENT_RULES.timerAnnounceAtSeconds).toEqual([600, 60]);
    });

    it("gives a new quiz 3 attempts per 90 days, a 7-day gap, a 70% pass mark and 24 months of validity", async () => {
      const parsed = CreateQuizSchema.parse(quizBody());
      expect(parsed).toMatchObject({ maxAttempts: 3, attemptWindowDays: 90, retakeGapSeconds: 604_800, passingScorePct: 70, validityMonths: 24, level: "beginner" });
      const id = await makeQuiz();
      const row = await prisma.quiz.findUniqueOrThrow({ where: { id } });
      expect(row).toMatchObject({ maxAttempts: 3, attemptWindowDays: 90, retakeGapSeconds: 604_800, passingScorePct: 70, validityMonths: 24, version: 1, visibility: "listed" });
    });

    it("accepts a pass mark from 60 to 80 and refuses 59 and 81", async () => {
      await admin.post("/api/quizzes").send(quizBody({ passingScorePct: 59 })).expect(400);
      await admin.post("/api/quizzes").send(quizBody({ passingScorePct: 81 })).expect(400);
      await makeQuiz({ passingScorePct: 60 });
      await makeQuiz({ passingScorePct: 80 });
    });

    it("on edit, holds a changed pass mark to 60-80 but lets a legacy value stay as it is", async () => {
      const legacy = await prisma.quiz.create({
        data: { title: "legacy", description: "x", categoryId, createdById: adminId, isPublished: true, passingScorePct: 50 },
      });
      quizIds.push(legacy.id);
      await admin.put(`/api/quizzes/${legacy.id}`).send({ title: "renamed", passingScorePct: 50 }).expect(200);
      await admin.put(`/api/quizzes/${legacy.id}`).send({ passingScorePct: 55 }).expect(400);
      await admin.put(`/api/quizzes/${legacy.id}`).send({ passingScorePct: 65 }).expect(200);
      expect((await prisma.quiz.findUniqueOrThrow({ where: { id: legacy.id } })).version).toBe(2);
    });

    it("requires the question pool to be at least twice one attempt", async () => {
      await admin.post("/api/quizzes").send(quizBody({ questionsPerAttempt: 4 }, 7)).expect(400);
      await makeQuiz({ questionsPerAttempt: 3 }, 6);
      const id = await makeQuiz({}, 4);
      await admin.put(`/api/quizzes/${id}`).send({ questionsPerAttempt: 3 }).expect(400);
      await admin.put(`/api/quizzes/${id}`).send({ questionsPerAttempt: 2 }).expect(200);
    });
  });

  describe("honesty statement", () => {
    it("is required before a new attempt and recorded with its version", async () => {
      const id = await makeQuiz();
      await taker.post(`/api/quizzes/${id}/attempts`).send({}).expect(400);
      await taker.post(`/api/quizzes/${id}/attempts`).send({ honestyAccepted: false }).expect(400);
      expect(await prisma.quizAttempt.count({ where: { quizId: id } })).toBe(0);
      const res = await start(id).expect(201);
      const row = await prisma.quizAttempt.findUniqueOrThrow({ where: { id: res.body.id } });
      expect(row.honestyAcceptedAt).not.toBeNull();
      expect(row.honestyVersion).toBeTruthy();
      expect(row).toMatchObject({ quizVersion: 1, level: "beginner", verificationOutcome: "not_requested" });
    });

    it("does not ask again when it resumes the running attempt", async () => {
      const id = await makeQuiz();
      const first = await start(id).expect(201);
      const again = await taker.post(`/api/quizzes/${id}/attempts`).send({}).expect(201);
      expect(again.body.id).toBe(first.body.id);
    });
  });

  describe("3 attempts in any 90 days and the 7-day retake gap", () => {
    it("refuses a 4th attempt inside 90 days, and frees a slot when the oldest is older than 90 days", async () => {
      const id = await makeQuiz({ retakeGapSeconds: 0 });
      for (let i = 0; i < 3; i++) await finishAttempt(id, false);
      const blocked = await start(id).expect(409);
      expect(blocked.body.message).toMatch(/all your attempts/);
      const mine = await taker.get(`/api/quizzes/${id}/attempts/mine`).expect(200);
      expect(mine.body.status).toMatchObject({ maxAttempts: 3, attemptsUsed: 3, attemptsRemaining: 0, canStart: false, blockedReason: "limit_reached", attemptWindowDays: 90 });
      // The oldest attempt began 89 days ago: it still counts, and the slot frees tomorrow.
      const oldest = (await prisma.quizAttempt.findMany({ where: { quizId: id }, orderBy: { startedAt: "asc" } }))[0]!;
      await prisma.quizAttempt.update({ where: { id: oldest.id }, data: { startedAt: new Date(Date.now() - 89 * DAY), submittedAt: new Date(Date.now() - 89 * DAY) } });
      await start(id).expect(409);
      const status = (await taker.get(`/api/quizzes/${id}/attempts/mine`).expect(200)).body.status;
      const frees = new Date(status.nextAttemptAt).getTime();
      expect(frees).toBeGreaterThan(Date.now() + 0.9 * DAY);
      expect(frees).toBeLessThan(Date.now() + 1.1 * DAY);
      // At 91 days it no longer counts.
      await prisma.quizAttempt.update({ where: { id: oldest.id }, data: { startedAt: new Date(Date.now() - 91 * DAY) } });
      await start(id).expect(201);
    });

    it("refuses a retake inside 7 days of a failed attempt and shows the next available date", async () => {
      const id = await makeQuiz();
      const { attemptId } = await finishAttempt(id, false);
      const blocked = await start(id).expect(409);
      expect(blocked.body.message).toMatch(/retake/);
      const status = (await taker.get(`/api/quizzes/${id}/attempts/mine`).expect(200)).body.status;
      expect(status).toMatchObject({ canStart: false, blockedReason: "retake_gap" });
      const submitted = (await prisma.quizAttempt.findUniqueOrThrow({ where: { id: attemptId } })).submittedAt!;
      expect(new Date(status.nextAttemptAt).getTime()).toBe(submitted.getTime() + 7 * DAY);
      // Six days later: still inside the gap. Eight days later: open.
      await prisma.quizAttempt.update({ where: { id: attemptId }, data: { submittedAt: new Date(Date.now() - 6 * DAY) } });
      await start(id).expect(409);
      await prisma.quizAttempt.update({ where: { id: attemptId }, data: { submittedAt: new Date(Date.now() - 8 * DAY) } });
      await start(id).expect(201);
    });

    it("lets a member who passed retake straight away (renewal), the gap being for failed attempts", async () => {
      const id = await makeQuiz();
      const { res } = await finishAttempt(id, true);
      expect(res.body.passed).toBe(true);
      await start(id).expect(201);
    });
  });

  describe("one active attempt, pool and autosave (TEST-049)", () => {
    it("rejects a second active attempt by returning the running one", async () => {
      const id = await makeQuiz();
      const a = await start(id).expect(201);
      const b = await start(id).expect(201);
      expect(b.body.id).toBe(a.body.id);
      expect(await prisma.quizAttempt.count({ where: { quizId: id, status: "in_progress" } })).toBe(1);
    });

    it("draws the attempt's questions at random from the pool, without the answer key", async () => {
      const id = await makeQuiz({ questionsPerAttempt: 3, retakeGapSeconds: 0 }, 10);
      const a = await start(id).expect(201);
      const view = await taker.get(`/api/quizzes/${id}/attempts/${a.body.id}`).expect(200);
      expect(view.body.questions).toHaveLength(3);
      const poolIds = new Set((await pool(id)).map((q) => q.id));
      for (const q of view.body.questions) {
        expect(poolIds.has(q.id)).toBe(true);
        for (const o of q.options) expect(o).not.toHaveProperty("isCorrect");
      }
      expect(JSON.stringify(view.body)).not.toMatch(/isCorrect/);
      // The public page never carries the pool.
      const page = await request(app.getHttpServer()).get(`/api/quizzes/${id}`).expect(200);
      expect(page.body.questions).toBeUndefined();
      expect(page.body.questionCount).toBe(3);
      // Over several draws the order and the subset vary.
      const seen = new Set<string>([view.body.questions.map((q: { id: string }) => q.id).join()]);
      for (let i = 0; i < 6; i++) {
        await prisma.quizAttempt.deleteMany({ where: { quizId: id } });
        const r = await start(id).expect(201);
        const v = await taker.get(`/api/quizzes/${id}/attempts/${r.body.id}`).expect(200);
        seen.add(v.body.questions.map((q: { id: string }) => q.id).join());
      }
      expect(seen.size).toBeGreaterThan(1);
    });

    it("saves each answer, resumes the same attempt with the saved answers and the same deadline", async () => {
      const id = await makeQuiz({ timeLimitSeconds: 1800 });
      const a = await start(id).expect(201);
      const view = await taker.get(`/api/quizzes/${id}/attempts/${a.body.id}`).expect(200);
      const q0 = view.body.questions[0];
      await taker.put(`/api/quizzes/${id}/attempts/${a.body.id}/answers/${q0.id}`).send({ selectedOptionIds: [q0.options[1].id], flagged: true, revision: 1 }).expect(200);
      // "Reload": a new start returns the running attempt, and the view returns what was saved.
      const resumed = await start(id).expect(201);
      expect(resumed.body.id).toBe(a.body.id);
      expect(resumed.body.deadlineAt).toBe(a.body.deadlineAt);
      const again = await taker.get(`/api/quizzes/${id}/attempts/${a.body.id}`).expect(200);
      expect(again.body.answers).toEqual([{ questionId: q0.id, selectedOptionIds: [q0.options[1].id], flagged: true, revision: 1 }]);
      expect(new Date(again.body.deadlineAt).getTime()).toBe(new Date(a.body.deadlineAt).getTime());
      const remaining = new Date(again.body.deadlineAt).getTime() - new Date(again.body.serverNow).getTime();
      expect(remaining).toBeGreaterThan(1790_000);
      expect(remaining).toBeLessThanOrEqual(1800_000);
    });

    it("is idempotent: the same save twice changes nothing, and an older save does not overwrite a newer one", async () => {
      const id = await makeQuiz();
      const a = await start(id).expect(201);
      const view = await taker.get(`/api/quizzes/${id}/attempts/${a.body.id}`).expect(200);
      const q = view.body.questions[0];
      const url = `/api/quizzes/${id}/attempts/${a.body.id}/answers/${q.id}`;
      const first = await taker.put(url).send({ selectedOptionIds: [q.options[0].id], revision: 2 }).expect(200);
      const twice = await taker.put(url).send({ selectedOptionIds: [q.options[0].id], revision: 2 }).expect(200);
      expect(twice.body).toMatchObject({ selectedOptionIds: first.body.selectedOptionIds, revision: 2, saved: true });
      const stale = await taker.put(url).send({ selectedOptionIds: [q.options[1].id], revision: 1 }).expect(200);
      expect(stale.body).toMatchObject({ saved: false, selectedOptionIds: [q.options[0].id], revision: 2 });
      expect(await prisma.quizAttemptAnswer.count({ where: { attemptId: a.body.id } })).toBe(1);
      // Parallel first saves of the same question leave one row.
      const q2 = view.body.questions[1];
      const u2 = `/api/quizzes/${id}/attempts/${a.body.id}/answers/${q2.id}`;
      await Promise.all([1, 2, 3].map((r) => taker.put(u2).send({ selectedOptionIds: [q2.options[0].id], revision: r })));
      expect(await prisma.quizAttemptAnswer.count({ where: { attemptId: a.body.id, questionId: q2.id } })).toBe(1);
    });

    it("rejects an option from another question, two answers to a single-choice question, and another member's attempt", async () => {
      const id = await makeQuiz();
      const a = await start(id).expect(201);
      const view = await taker.get(`/api/quizzes/${id}/attempts/${a.body.id}`).expect(200);
      const [q0, q1] = view.body.questions;
      const url = `/api/quizzes/${id}/attempts/${a.body.id}/answers/${q0.id}`;
      await taker.put(url).send({ selectedOptionIds: [q1.options[0].id], revision: 1 }).expect(400);
      await taker.put(url).send({ selectedOptionIds: [q0.options[0].id, q0.options[1].id], revision: 1 }).expect(400);
      await other.put(url).send({ selectedOptionIds: [q0.options[0].id], revision: 1 }).expect(403);
      await other.get(`/api/quizzes/${id}/attempts/${a.body.id}`).expect(403);
    });

    it("rejects an autosave after the deadline and marks the attempt expired", async () => {
      const id = await makeQuiz({ timeLimitSeconds: 600 });
      const a = await start(id).expect(201);
      const view = await taker.get(`/api/quizzes/${id}/attempts/${a.body.id}`).expect(200);
      const q = view.body.questions[0];
      await prisma.quizAttempt.update({ where: { id: a.body.id }, data: { deadlineAt: new Date(Date.now() - 1000) } });
      const res = await taker.put(`/api/quizzes/${id}/attempts/${a.body.id}/answers/${q.id}`).send({ selectedOptionIds: [q.options[0].id], revision: 1 }).expect(409);
      expect(res.body.message).toMatch(/time/i);
      expect((await prisma.quizAttempt.findUniqueOrThrow({ where: { id: a.body.id } })).status).toBe("expired");
      expect(await prisma.quizAttemptAnswer.count({ where: { attemptId: a.body.id } })).toBe(0);
    });

    it("rejects an autosave on a submitted attempt", async () => {
      const id = await makeQuiz();
      const { attemptId } = await finishAttempt(id, true);
      const q = (await pool(id))[0]!;
      await taker.put(`/api/quizzes/${id}/attempts/${attemptId}/answers/${q.id}`).send({ selectedOptionIds: [q.options[0].id], revision: 9 }).expect(409);
    });
  });

  describe("result (PRD-018)", () => {
    it("scores from the autosaved answers and records score, level, attempt number, version, date and verification outcome", async () => {
      const id = await makeQuiz({ level: "intermediate", passingScorePct: 70 }, 6);
      const a = await start(id).expect(201);
      const view = await taker.get(`/api/quizzes/${id}/attempts/${a.body.id}`).expect(200);
      const rows = await pool(id);
      // Right on the "Routing" questions (even), wrong on "Switching" (odd): 3 of 6 = 50%.
      for (const q of view.body.questions as { id: string }[]) {
        const row = rows.find((r) => r.id === q.id)!;
        const right = row.topic === "Routing";
        await taker.put(`/api/quizzes/${id}/attempts/${a.body.id}/answers/${q.id}`).send({ selectedOptionIds: [row.options[right ? 0 : 1].id], revision: 1 }).expect(200);
      }
      const res = await taker.post(`/api/quizzes/${id}/attempts/${a.body.id}/submit`).send({}).expect(201);
      expect(res.body).toMatchObject({ scorePct: 50, passed: false, certificate: null });
      const result = res.body.result;
      expect(result).toMatchObject({
        scorePct: 50,
        passMarkPct: 70,
        passed: false,
        level: "intermediate",
        quizVersion: 1,
        attemptNumber: 1,
        verificationOutcome: "not_requested",
        weakTopics: ["Switching"],
        certificate: null,
      });
      expect(result.topicScores).toEqual([
        { topic: "Switching", correct: 0, total: 3, pct: 0 },
        { topic: "Routing", correct: 3, total: 3, pct: 100 },
      ]);
      expect(new Date(result.submittedAt).getTime()).toBeLessThanOrEqual(Date.now());
      expect(new Date(result.nextAttemptAt).getTime()).toBeGreaterThan(Date.now() + 6.9 * DAY);
      expect(result.attemptsRemaining).toBe(2);
      // Correct answers are not revealed anywhere in the result.
      expect(JSON.stringify(res.body)).not.toMatch(/isCorrect|selectedOptionIds|right/);
      const fetched = await taker.get(`/api/quizzes/${id}/attempts/${a.body.id}/result`).expect(200);
      expect(fetched.body.weakTopics).toEqual(["Switching"]);
      const viewAfter = await taker.get(`/api/quizzes/${id}/attempts/${a.body.id}`).expect(200);
      expect(viewAfter.body).toMatchObject({ status: "submitted", questions: [], answers: [] });
    });

    it("does not create a verified label on a pass: the outcome stays 'not requested'", async () => {
      const id = await makeQuiz();
      const { res } = await finishAttempt(id, true);
      expect(res.body.result).toMatchObject({ passed: true, scorePct: 100, weakTopics: [], verificationOutcome: "not_requested" });
      expect(res.body.certificate).toBeTruthy();
    });

    it("scores a question that was not answered as wrong, and submits only once", async () => {
      const id = await makeQuiz({}, 4);
      const a = await start(id).expect(201);
      const [first, second] = await Promise.all([
        taker.post(`/api/quizzes/${id}/attempts/${a.body.id}/submit`).send({}),
        taker.post(`/api/quizzes/${id}/attempts/${a.body.id}/submit`).send({}),
      ]);
      expect([first.status, second.status].sort()).toEqual([201, 400]);
      expect((await prisma.quizAttempt.findUniqueOrThrow({ where: { id: a.body.id } })).scorePct).toBe(0);
    });
  });

  describe("validity: 24 months and a reminder 60 days before expiry", () => {
    it("adds calendar months, clamping the day", () => {
      expect(addMonths(new Date("2026-01-31T10:00:00Z"), 1).toISOString()).toBe("2026-02-28T10:00:00.000Z");
      expect(addMonths(new Date("2026-11-22T10:00:00Z"), 24).toISOString()).toBe("2028-11-22T10:00:00.000Z");
    });

    it("gives a pass a certificate that is valid for 24 months", async () => {
      const id = await makeQuiz();
      const { res } = await finishAttempt(id, true);
      const cert = await prisma.certificate.findUniqueOrThrow({ where: { id: res.body.certificate.id } });
      expect(cert.expiresAt!.toISOString()).toBe(addMonths(cert.issuedAt, 24).toISOString());
      expect(res.body.result.certificate.expiresAt).toBe(cert.expiresAt!.toISOString());
      const verified = await request(app.getHttpServer()).get(`/api/quizzes/certificates/verify/${cert.certificateNumber}`).expect(200);
      expect(verified.body).toMatchObject({ expired: false });
      await prisma.certificate.update({ where: { id: cert.id }, data: { expiresAt: new Date(Date.now() - DAY) } });
      const expired = await request(app.getHttpServer()).get(`/api/quizzes/certificates/verify/${cert.certificateNumber}`).expect(200);
      expect(expired.body.expired).toBe(true);
    });

    it("does not expire the certificates of a quiz made before validity existed", async () => {
      const legacy = await prisma.quiz.create({
        data: { title: "legacy", description: "x", categoryId, createdById: adminId, isPublished: true, retakeGapSeconds: 0, questions: { create: [{ questionText: "Q", questionType: "single_choice", options: { create: [{ optionText: "a", isCorrect: true, position: 0 }, { optionText: "b", position: 1 }] } }] } },
      });
      quizIds.push(legacy.id);
      const { res } = await finishAttempt(legacy.id, true);
      expect(res.body.certificate.expiresAt).toBeNull();
    });

    it("sends one reminder when a certificate is within 60 days of expiry, and none earlier or twice", async () => {
      const service = app.get(CertificateExpiryService);
      const id = await makeQuiz({ retakeGapSeconds: 0 });
      const mk = async (daysLeft: number) => {
        const { res } = await finishAttempt(id, true);
        await prisma.certificate.update({ where: { id: res.body.certificate.id }, data: { expiresAt: new Date(Date.now() + daysLeft * DAY) } });
        return res.body.certificate.id as string;
      };
      const soon = await mk(59);
      const far = await mk(61);
      // Only the quizzes of this test count: older certificates of this member are not near expiry.
      expect(await service.sendDueReminders(new Date())).toBe(1);
      expect((await prisma.certificate.findUniqueOrThrow({ where: { id: soon } })).expiryReminderSentAt).not.toBeNull();
      expect((await prisma.certificate.findUniqueOrThrow({ where: { id: far } })).expiryReminderSentAt).toBeNull();
      expect(await service.sendDueReminders(new Date())).toBe(0);
      // In 2 days the second certificate is inside the 60-day window.
      expect(await service.sendDueReminders(new Date(Date.now() + 2 * DAY))).toBe(1);
      // The member gets an in-app notification of the right type.
      await waitFor(async () => (await prisma.notification.count({ where: { userId: takerId, type: "badge_expiry" } })) >= 2);
      const note = await prisma.notification.findFirstOrThrow({ where: { userId: takerId, type: "badge_expiry" } });
      expect(note.payload).toMatchObject({ quizTitle: "AE quiz" });
    });

    it("does not remind about a revoked or already expired certificate", async () => {
      const service = app.get(CertificateExpiryService);
      const id = await makeQuiz({ retakeGapSeconds: 0 });
      const a = await finishAttempt(id, true);
      await prisma.certificate.update({ where: { id: a.res.body.certificate.id }, data: { expiresAt: new Date(Date.now() - DAY) } });
      const b = await finishAttempt(id, true);
      await prisma.certificate.update({ where: { id: b.res.body.certificate.id }, data: { expiresAt: new Date(Date.now() + 10 * DAY), revokedAt: new Date() } });
      expect(await service.sendDueReminders(new Date())).toBe(0);
    });
  });

  describe("extra time approved by an Admin", () => {
    it("is refused for a member, needs a reason and a timed quiz", async () => {
      const id = await makeQuiz({ timeLimitSeconds: 600 });
      const body = { userId: takerId, extraSeconds: 300, reason: "Needs extra time for a screen reader" };
      await taker.post(`/api/quizzes/${id}/extra-time`).send(body).expect(403);
      await admin.post(`/api/quizzes/${id}/extra-time`).send({ ...body, reason: "short" }).expect(400);
      const untimed = await makeQuiz();
      await admin.post(`/api/quizzes/${untimed}/extra-time`).send(body).expect(400);
    });

    it("adds time to the member's next attempt, once, and writes an audit entry with the reason", async () => {
      const id = await makeQuiz({ timeLimitSeconds: 600 });
      const reason = "Screen reader user, approved after a written request";
      const res = await admin.post(`/api/quizzes/${id}/extra-time`).send({ userId: takerId, extraSeconds: 300, reason }).expect(201);
      expect(res.body).toMatchObject({ extraSeconds: 300, appliedToAttemptId: null });
      const log = await prisma.adminActivityLog.findFirstOrThrow({ where: { action: "quiz_extra_time_granted", targetId: id, actorId: adminId } });
      expect(log.reason).toBe(reason);
      expect(log.details).toMatchObject({ memberId: takerId, extraSeconds: 300 });
      const a = await start(id).expect(201);
      expect(new Date(a.body.deadlineAt).getTime() - new Date(a.body.startedAt).getTime()).toBe(900_000);
      expect(a.body.extraSeconds).toBe(300);
      // The grant is used once: it now belongs to that attempt and is not added to another.
      const grants = await prisma.quizExtraTimeGrant.findMany({ where: { quizId: id, userId: takerId } });
      expect(grants).toHaveLength(1);
      expect(grants[0]!.attemptId).toBe(a.body.id);
    });

    it("adds time to a running attempt at once", async () => {
      const id = await makeQuiz({ timeLimitSeconds: 600 });
      const a = await start(id).expect(201);
      const before = new Date(a.body.deadlineAt).getTime();
      const res = await admin.post(`/api/quizzes/${id}/extra-time`).send({ userId: takerId, extraSeconds: 120, reason: "Approved on request by the Admin" }).expect(201);
      expect(res.body.appliedToAttemptId).toBe(a.body.id);
      const view = await taker.get(`/api/quizzes/${id}/attempts/${a.body.id}`).expect(200);
      expect(new Date(view.body.deadlineAt).getTime()).toBe(before + 120_000);
      expect(view.body.extraSeconds).toBe(120);
    });
  });

  async function waitFor(check: () => Promise<boolean>, ms = 15_000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await check()) return;
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error("waitFor timed out");
  }
});
