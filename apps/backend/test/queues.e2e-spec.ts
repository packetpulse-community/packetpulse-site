import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test, TestingModule } from "@nestjs/testing";
import { Queue, Worker } from "bullmq";
import { getJobQueueToken, type JobQueue } from "../src/common/jobs";
import { REDIS_MODES, jobInfraImports } from "./helpers/redis-modes";
import { randomUUID } from "node:crypto";
import { EmailQueueService } from "../src/modules/notifications/application/services/email-queue.service";
import { NotificationsService } from "../src/modules/notifications/application/services/notifications.service";
import { MailDeliveryError, MailerService } from "../src/modules/notifications/infrastructure/email/mailer.service";
import { EmailProcessor } from "../src/modules/notifications/infrastructure/queue/email.processor";
import { FanoutProcessor } from "../src/modules/notifications/infrastructure/queue/fanout.processor";
import { PrismaService } from "../src/prisma/prisma.service";
import { RealtimeEmitterService } from "../src/common/realtime/realtime-emitter.service";

// TEST-009 (job part, TASK-016): background jobs retry without duplicating.
// Runs the real queue services and processors on an isolated BullMQ prefix with a mailer
// test double, so parallel suites on the same Redis never see these jobs (and vice versa).
describe.each(REDIS_MODES)("Background jobs (e2e), Redis mode %s", (mode) => {
  const prefix = `test-queues-${randomUUID().slice(0, 8)}`;
  const redisUrl = process.env.REDIS_URL!;
  let moduleRef: TestingModule;
  let emailQueue: JobQueue;
  let fanoutQueue: JobQueue;
  let emails: EmailQueueService;
  let notifications: NotificationsService;
  let processor: EmailProcessor;
  let errorLog: jest.SpyInstance;
  let realDbRef: PrismaService | undefined;

  // Mailer double: counts sends and fails the next N calls (permanently or not).
  const mailer = {
    sends: 0,
    failNext: 0,
    failPermanent: false,
    async send() {
      if (this.failNext > 0) {
        this.failNext--;
        throw new MailDeliveryError("provider down", this.failPermanent);
      }
      this.sends++;
    },
    reset() {
      this.sends = 0;
      this.failNext = 0;
      this.failPermanent = false;
    },
  };
  const prismaStub = { notification: { create: jest.fn(async ({ data }) => ({ id: randomUUID(), ...data })) } };
  const realtimeStub = { emit: jest.fn(async () => undefined) };

  async function waitFor(check: () => Promise<boolean> | boolean, ms = 15_000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await check()) return;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error("waitFor timed out");
  }
  const alertLines = () =>
    errorLog.mock.calls
      .map((c) => String(c[0]))
      .filter((l) => l.startsWith("{") && l.includes('"alert":true'))
      .map((l) => JSON.parse(l) as Record<string, unknown>);

  beforeAll(async () => {
    // The Postgres driver needs a working $queryRaw; the fan-out processor's notification table stays a stub.
    const realDb = new PrismaService();
    const prismaForMode =
      mode === "off"
        ? { ...prismaStub, $queryRaw: realDb.$queryRaw.bind(realDb), $executeRaw: realDb.$executeRaw.bind(realDb), $transaction: realDb.$transaction.bind(realDb) }
        : prismaStub;
    realDbRef = realDb;
    const config = { get: (k: string) => ({ QUEUE_BACKOFF_MS: "50", FRONTEND_URL: "http://localhost:3000", REDIS_URL: redisUrl })[k] };
    moduleRef = await Test.createTestingModule({
      imports: jobInfraImports(mode, {
        prefix,
        queues: ["email", "fanout"],
        globals: [
          { provide: PrismaService, useValue: prismaForMode },
          { provide: ConfigService, useValue: config },
        ],
      }),
      providers: [
        EmailQueueService,
        NotificationsService,
        EmailProcessor,
        FanoutProcessor,
        { provide: MailerService, useValue: mailer },
        { provide: RealtimeEmitterService, useValue: realtimeStub },
      ],
    }).compile();
    await moduleRef.init();
    emailQueue = moduleRef.get(getJobQueueToken("email"));
    fanoutQueue = moduleRef.get(getJobQueueToken("fanout"));
    emails = moduleRef.get(EmailQueueService);
    notifications = moduleRef.get(NotificationsService);
    processor = moduleRef.get(EmailProcessor);
  });

  beforeEach(() => {
    mailer.reset();
    errorLog = jest.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  afterAll(async () => {
    // Only this run's prefix is touched.
    await emailQueue.obliterate();
    await fanoutQueue.obliterate();
    await moduleRef.close();
    await realDbRef?.$disconnect();
  });

  // ON-mode polling fix (docs/ops/redis-usage.md): drainDelay 60 s instead of 5 s must not slow delivery.
  it("workers idle with a long drainDelay still pick up a new job at once", async () => {
    const { STALL_SETTINGS } = jest.requireActual("../src/modules/notifications/infrastructure/queue/queue-config") as typeof import("../src/modules/notifications/infrastructure/queue/queue-config");
    expect(STALL_SETTINGS).toMatchObject({ drainDelay: 60, stalledInterval: 120_000, lockDuration: 30_000, maxStalledCount: 1 });
    await new Promise((r) => setTimeout(r, 1500)); // the workers are idle and blocked
    const started = Date.now();
    const job = await emails.sendPasswordResetOtp("fast@example.com", "246810");
    await waitFor(async () => (await emailQueue.getState(job.id!)) === "completed");
    expect(Date.now() - started).toBeLessThan(1500);
    expect(mailer.sends).toBe(1);
  });

  it("a job that fails twice then succeeds is sent exactly once and completes", async () => {
    mailer.failNext = 2;
    const job = await emails.sendPasswordResetOtp("retry@example.com", "123456");
    await waitFor(async () => (await emailQueue.getState(job.id!)) === "completed");
    expect(mailer.sends).toBe(1);
    expect((await emailQueue.getJob(job.id!))!.attemptsMade).toBe(3);
    expect(alertLines()).toHaveLength(0);
  });

  it("the same idempotency key enqueued twice sends once", async () => {
    const a = await emails.sendVerificationEmail("dupe@example.com", "tok-1");
    const b = await emails.sendVerificationEmail("dupe@example.com", "tok-1");
    expect(b.id).toBe(a.id);
    await waitFor(async () => (await emailQueue.getState(a.id!)) === "completed");
    await new Promise((r) => setTimeout(r, 300));
    expect(mailer.sends).toBe(1);
    // a different token is a different logical job
    const c = await emails.sendVerificationEmail("dupe@example.com", "tok-2");
    expect(c.id).not.toBe(a.id);
    await waitFor(async () => (await emailQueue.getState(c.id!)) === "completed");
    expect(mailer.sends).toBe(2);
    // the job id never contains the token or address
    expect(a.id).not.toContain("tok-1");
    expect(a.id).not.toContain("dupe");
  });

  it("a job that always fails ends failed after the configured attempts, with an alert line", async () => {
    mailer.failNext = 99;
    const job = await emails.sendPasswordResetOtp("always@example.com", "999999");
    await waitFor(async () => (await emailQueue.getState(job.id!)) === "failed");
    const stored = (await emailQueue.getJob(job.id!))!;
    expect(stored.attemptsMade).toBe(5);
    expect(mailer.sends).toBe(0);
    await waitFor(() => alertLines().length > 0);
    const alerts = alertLines();
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      alert: true,
      event: "job_failed",
      queue: "email",
      jobId: job.id,
      attempts: 5,
      permanent: false,
      domain: "example.com",
    });
    const line = JSON.stringify(alerts[0]);
    expect(line).not.toContain("always@");
    expect(line).not.toContain("999999");
  });

  it("a permanent failure does not retry", async () => {
    mailer.failNext = 99;
    mailer.failPermanent = true;
    const job = await emails.sendPasswordChangedNotice("perm@example.com");
    await waitFor(async () => (await emailQueue.getState(job.id!)) === "failed");
    expect((await emailQueue.getJob(job.id!))!.attemptsMade).toBe(1);
    await waitFor(() => alertLines().length > 0);
    expect(alertLines()[0]).toMatchObject({ event: "job_failed", permanent: true, attempts: 1 });
  });

  it("an invalid recipient fails at once without calling the mailer", async () => {
    mailer.failNext = 0;
    const job = await emails.sendPasswordChangedNotice("not-an-address");
    await waitFor(async () => (await emailQueue.getState(job.id!)) === "failed");
    expect((await emailQueue.getJob(job.id!))!.attemptsMade).toBe(1);
    expect(mailer.sends).toBe(0);
  });

  it("fan-out: same idempotency key creates one notification; no key creates each", async () => {
    prismaStub.notification.create.mockClear();
    const a = await notifications.notify("u1", "forum_reply" as never, { threadId: "t" }, "reply-1");
    const b = await notifications.notify("u1", "forum_reply" as never, { threadId: "t" }, "reply-1");
    expect(b.id).toBe(a.id);
    await waitFor(async () => (await fanoutQueue.getState(a.id!)) === "completed");
    expect(prismaStub.notification.create).toHaveBeenCalledTimes(1);
    const c = await notifications.notify("u1", "forum_reply" as never, { threadId: "t" });
    const d = await notifications.notify("u1", "forum_reply" as never, { threadId: "t" });
    expect(c.id).not.toBe(d.id);
    await waitFor(async () => (await fanoutQueue.getState(d.id!)) === "completed" && (await fanoutQueue.getState(c.id!)) === "completed");
    expect(prismaStub.notification.create).toHaveBeenCalledTimes(3);
  });

  it("fan-out: a realtime push failure after the row is saved does not retry or duplicate", async () => {
    prismaStub.notification.create.mockClear();
    realtimeStub.emit.mockRejectedValueOnce(new Error("socket down"));
    const job = await notifications.notify("u2", "forum_reply" as never, {}, "reply-rt");
    await waitFor(async () => (await fanoutQueue.getState(job.id!)) === "completed");
    expect(prismaStub.notification.create).toHaveBeenCalledTimes(1);
  });

  // BullMQ lock-renewal probe. The Postgres driver's stalled reclaim is tested in redis-off.e2e-spec.ts.
  (mode === "on" ? it : it.skip)("a stalled job is detected and raises an alert", async () => {
    const stallPrefixQueue = new Queue("email-stall-probe", { connection: { url: redisUrl }, prefix });
    // Never finishes and never renews its lock, so the lock lapses like a crashed worker's.
    const worker = new Worker("email-stall-probe", () => new Promise(() => undefined), {
      connection: { url: redisUrl },
      prefix,
      lockDuration: 300,
      stalledInterval: 300,
      skipLockRenewal: true,
    });
    const stalled: string[] = [];
    worker.on("stalled", (jobId) => {
      stalled.push(jobId);
      processor.onStalled(jobId); // the real handler the production worker uses
    });
    try {
      const job = await stallPrefixQueue.add("send", { to: "x@example.com" }, { jobId: "probe-1" });
      await waitFor(() => stalled.includes(job.id!), 20_000);
      const alert = alertLines().find((a) => a.event === "job_stalled");
      expect(alert).toMatchObject({ alert: true, queue: "email", jobId: "probe-1" });
    } finally {
      await worker.close(true);
      await stallPrefixQueue.obliterate({ force: true });
      await stallPrefixQueue.close();
    }
  });
});
