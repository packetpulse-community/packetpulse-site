import { INestApplication, Logger } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as bcrypt from "bcrypt";
import cookieParser from "cookie-parser";
import Redis from "ioredis";
import request from "supertest";
import { UnrecoverableError } from "bullmq";
import { randomUUID } from "node:crypto";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";
import { PostgresJobDriver } from "../src/common/jobs/postgres.driver";
import type { JobHandler, QueuedJob } from "../src/common/jobs";
import { PostgresCounters } from "../src/common/counters/counters";
import { resolveRedisMode } from "../src/common/redis/redis-mode";
import { MailerService } from "../src/modules/notifications/infrastructure/email/mailer.service";
import { EmailQueueService } from "../src/modules/notifications";
import { REDIS_CLIENT } from "../src/common/redis/redis.constants";
import { COUNTERS } from "../src/common/counters/counters";
import { JOB_DRIVER } from "../src/common/jobs";

// Redis mode OFF (owner request 24 Nov 2026). Asserts the values the final documents set, with no
// Redis in the picture:
//   TASK-016 / TEST-009  a failed job retries and is never run twice; a stalled job raises an alert
//   SEC-06, PRD-001, Doc 1 s10.9  5 wrong codes lock for 15 minutes; limited resends
//   PRD-041 / Doc 1 s10.3  delayed (quiet-hours) emails survive a restart
//   PRD-045 and others   scheduled sweeps run once per period across instances
jest.setTimeout(90_000);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function waitFor(check: () => Promise<boolean> | boolean, ms = 15_000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await check()) return;
    await sleep(40);
  }
  throw new Error("waitFor timed out");
}

describe("Redis mode off: Postgres drivers (e2e)", () => {
  let prisma: PrismaService;
  const drivers: PostgresJobDriver[] = [];
  const queueName = () => `off-${randomUUID().slice(0, 8)}`;
  const newDriver = () => {
    const d = new PostgresJobDriver(prisma);
    drivers.push(d);
    return d;
  };

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
  });
  afterAll(async () => {
    await Promise.all(drivers.map((d) => d.close()));
    await prisma.$executeRaw`DELETE FROM background_jobs WHERE queue LIKE 'off-%'`;
    await prisma.$executeRaw`DELETE FROM rate_counters WHERE key LIKE 'offtest:%'`;
    await prisma.$disconnect();
  });

  function handler(over: Partial<JobHandler> & { runs?: string[] } = {}) {
    const events: { failed: { attempts: number; msg: string }[]; stalled: string[]; completed: string[] } = { failed: [], stalled: [], completed: [] };
    const h: JobHandler = {
      process: over.process ?? (async () => undefined),
      onCompleted: (j) => void events.completed.push(String(j.id)),
      onFailed: (j, e) => void events.failed.push({ attempts: j?.attemptsMade ?? -1, msg: e.message }),
      onStalled: (id) => void events.stalled.push(id),
    };
    return { h, events };
  }

  describe("jobs (TASK-016, TEST-009)", () => {
    it("a job that fails twice then succeeds runs to completion once, with exponential backoff", async () => {
      const q = queueName();
      const d = newDriver();
      let calls = 0;
      const times: number[] = [];
      const { h, events } = handler({
        process: async () => {
          times.push(Date.now());
          if (++calls < 3) throw new Error("provider down");
        },
      });
      await d.startWorker(q, h, { concurrency: 1 });
      const job = await d.queue(q).add("send", { n: 1 }, { attempts: 5, backoff: { type: "exponential", delay: 200 }, jobId: "k1" });
      await waitFor(async () => (await d.queue(q).getState("k1")) === "completed");
      expect(calls).toBe(3);
      expect((await d.queue(q).getJob(job.id!))!.attemptsMade).toBe(3);
      expect(events.failed.map((f) => f.attempts)).toEqual([1, 2]); // onFailed sees the tries made so far
      // 200 ms after the first failure, 400 ms after the second (delay x 2^(tries-1))
      expect(times[1]! - times[0]!).toBeGreaterThanOrEqual(190);
      expect(times[2]! - times[1]!).toBeGreaterThanOrEqual(390);
    });

    it("the same idempotency key is one job, including after it finished", async () => {
      const q = queueName();
      const d = newDriver();
      let calls = 0;
      await d.startWorker(q, handler({ process: async () => void calls++ }).h, {});
      const a = await d.queue(q).add("x", {}, { jobId: "same" });
      const b = await d.queue(q).add("x", {}, { jobId: "same" });
      expect(b.id).toBe(a.id);
      await waitFor(async () => (await d.queue(q).getState("same")) === "completed");
      await d.queue(q).add("x", {}, { jobId: "same" });
      await sleep(400);
      expect(calls).toBe(1);
      // a finished job can be removed on purpose so the key can run again
      expect(await d.queue(q).removeFinished("same")).toBe(true);
      await d.queue(q).add("x", {}, { jobId: "same" });
      await waitFor(() => calls === 2);
    });

    it("a permanent failure (UnrecoverableError) is not retried and ends failed", async () => {
      const q = queueName();
      const d = newDriver();
      let calls = 0;
      const { h, events } = handler({
        process: async () => {
          calls++;
          throw new UnrecoverableError("bad address");
        },
      });
      await d.startWorker(q, h, {});
      await d.queue(q).add("x", {}, { attempts: 5, backoff: { type: "exponential", delay: 50 }, jobId: "perm" });
      await waitFor(async () => (await d.queue(q).getState("perm")) === "failed");
      await sleep(300);
      expect(calls).toBe(1);
      expect(events.failed).toEqual([{ attempts: 1, msg: "bad address" }]);
    });

    it("a job that always fails ends failed after the configured attempts", async () => {
      const q = queueName();
      const d = newDriver();
      let calls = 0;
      await d.startWorker(q, handler({ process: async () => { calls++; throw new Error("always"); } }).h, {});
      await d.queue(q).add("x", {}, { attempts: 3, backoff: { type: "fixed", delay: 30 }, jobId: "always" });
      await waitFor(async () => (await d.queue(q).getState("always")) === "failed");
      expect((await d.queue(q).getJob("always"))!.attemptsMade).toBe(3);
      expect(calls).toBe(3);
    });

    it("concurrency limit: never more than N jobs at once", async () => {
      const q = queueName();
      const d = newDriver();
      let now = 0;
      let peak = 0;
      let done = 0;
      await d.startWorker(
        q,
        handler({
          process: async () => {
            peak = Math.max(peak, ++now);
            await sleep(120);
            now--;
            done++;
          },
        }).h,
        { concurrency: 2 },
      );
      for (let i = 0; i < 6; i++) await d.queue(q).add("x", { i }, { jobId: `c${i}` });
      await waitFor(() => done === 6);
      expect(peak).toBe(2);
    });

    it("two instances never run the same job twice (SKIP LOCKED)", async () => {
      const q = queueName();
      const a = newDriver();
      const b = newDriver();
      const seen: string[] = [];
      const mk = () => handler({ process: async (job: QueuedJob) => void seen.push(String(job.id)) }).h;
      await a.startWorker(q, mk(), { concurrency: 3 });
      await b.startWorker(q, mk(), { concurrency: 3 });
      for (let i = 0; i < 20; i++) await a.queue(q).add("x", {}, { jobId: `m${i}` });
      await waitFor(() => seen.length >= 20);
      await sleep(300);
      expect(seen.length).toBe(20);
      expect(new Set(seen).size).toBe(20);
    });

    it("a delayed job survives a restart and runs on time (PRD-041 quiet hours)", async () => {
      const q = queueName();
      const first = newDriver();
      await first.queue(q).add("mail", { to: "a@example.com" }, { delay: 1500, jobId: "later" });
      expect(await first.queue(q).getState("later")).toBe("delayed");
      expect((await first.queue(q).counts()).delayed).toBe(1);
      await first.close(); // the "restart"
      const second = newDriver();
      const ran: number[] = [];
      const started = Date.now();
      await second.startWorker(q, handler({ process: async () => void ran.push(Date.now() - started) }).h, {});
      await sleep(600);
      expect(ran).toHaveLength(0); // not early
      await waitFor(() => ran.length === 1);
      expect(ran[0]).toBeGreaterThanOrEqual(1000);
      expect(ran[0]).toBeLessThan(4000);
    });

    it("a stalled job is reclaimed once, raises the stalled handler, then fails after maxStalledCount", async () => {
      const q = queueName();
      const d = newDriver();
      const { h, events } = handler({ process: async () => new Promise(() => undefined) }); // hangs and renews no lock
      // lockDuration 200 ms; the renewal timer would keep it alive, so simulate a dead worker by writing the lock back
      await d.startWorker(q, h, { concurrency: 3, lockDuration: 200, stalledInterval: 150, maxStalledCount: 1 });
      await d.queue(q).add("x", {}, { jobId: "stuck", attempts: 3 });
      await waitFor(async () => (await d.queue(q).getState("stuck")) === "active");
      const kill = async () => prisma.$executeRaw`UPDATE background_jobs SET locked_at = timezone('utc', now()) - interval '1 hour', locked_by = 'dead-worker' WHERE queue = ${q}`;
      await kill();
      await waitFor(() => events.stalled.length >= 1);
      expect(events.stalled[0]).toBe("stuck");
      // taken again (it hangs again), killed again: second stall exceeds maxStalledCount and fails it
      await waitFor(async () => (await d.queue(q).getState("stuck")) === "active");
      await kill();
      await waitFor(async () => (await d.queue(q).getState("stuck")) === "failed");
      expect(events.failed.at(-1)!.msg).toMatch(/stalled more than allowable limit/);
      expect(events.stalled.length).toBe(2);
    });

    it("a scheduled sweep is inserted once per period even with two instances", async () => {
      const q = queueName();
      const a = newDriver();
      const b = newDriver();
      await Promise.all([a.queue(q).schedule("sweep", 60_000, { name: "sweep", data: {} }), b.queue(q).schedule("sweep", 60_000, { name: "sweep", data: {} })]);
      const rows = await prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM background_jobs WHERE queue = ${q}`;
      expect(Number(rows[0]!.n)).toBe(1);
    });

    it("the idle poll is every 15 to 30 seconds, not tighter", () => {
      // Documented values: see POLL_MIN_MS / POLL_MAX_MS in postgres.driver.ts.
      const { POLL_MIN_MS, POLL_MAX_MS } = jest.requireActual("../src/common/jobs/postgres.driver") as { POLL_MIN_MS: number; POLL_MAX_MS: number };
      expect([POLL_MIN_MS, POLL_MAX_MS]).toEqual([15_000, 30_000]);
    });
  });

  describe("counters (SEC-06, PRD-001, Doc 1 s10.9)", () => {
    let c: PostgresCounters;
    beforeAll(() => void (c = new PostgresCounters(prisma)));
    afterAll(() => c.close());

    it("counts up, keeps the first expiry, and reads 0 for an absent key", async () => {
      const k = `offtest:${randomUUID()}`;
      expect(await c.get(k)).toBe(0);
      expect(await c.increment(k, 900)).toBe(1);
      const ttl1 = await c.ttl(k);
      expect(ttl1).toBeGreaterThan(890);
      expect(ttl1).toBeLessThanOrEqual(900);
      expect(await c.increment(k, 5)).toBe(2); // a later call does not shorten the window
      expect(await c.ttl(k)).toBeGreaterThan(880);
      await c.delete(k);
      expect(await c.get(k)).toBe(0);
    });

    it("is atomic: 25 concurrent wrong codes count as 25", async () => {
      const k = `offtest:${randomUUID()}`;
      const results = await Promise.all(Array.from({ length: 25 }, () => c.increment(k, 900)));
      expect(Math.max(...results)).toBe(25);
      expect(new Set(results).size).toBe(25);
      expect(await c.get(k)).toBe(25);
    });

    it("an expired counter restarts at 1 and reads as 0 meanwhile", async () => {
      const k = `offtest:${randomUUID()}`;
      await c.increment(k, 900);
      await prisma.$executeRaw`UPDATE rate_counters SET expires_at = timezone('utc', now()) - interval '1 second' WHERE key = ${k}`;
      expect(await c.get(k)).toBe(0);
      expect(await c.ttl(k)).toBe(0);
      expect(await c.increment(k, 900)).toBe(1);
    });

    it("a cooldown is taken once and frees when it ends", async () => {
      const k = `offtest:${randomUUID()}`;
      expect(await c.setIfAbsent(k, 60)).toBe(true);
      expect(await c.setIfAbsent(k, 60)).toBe(false);
      expect(await c.ttl(k)).toBeGreaterThan(55);
      await prisma.$executeRaw`UPDATE rate_counters SET expires_at = timezone('utc', now()) - interval '1 second' WHERE key = ${k}`;
      expect(await c.setIfAbsent(k, 60)).toBe(true);
    });
  });

  describe("mode resolution", () => {
    it("the environment wins over the switch; the switch decides otherwise; default is on", async () => {
      await prisma.featureFlag.deleteMany({ where: { key: "infrastructure.redis" } });
      const base = { DATABASE_URL: process.env.DATABASE_URL, REDIS_URL: "redis://localhost:6380" };
      expect(await resolveRedisMode({ ...base })).toEqual({ mode: "on", source: "default" });
      await prisma.featureFlag.create({ data: { key: "infrastructure.redis", enabled: false } });
      try {
        expect(await resolveRedisMode({ ...base })).toEqual({ mode: "off", source: "flag" });
        expect(await resolveRedisMode({ ...base, REDIS_MODE: "on" })).toEqual({ mode: "on", source: "env" });
        expect(await resolveRedisMode({ ...base, REDIS_MODE: "off", REDIS_URL: undefined })).toEqual({ mode: "off", source: "env" });
        await expect(resolveRedisMode({ DATABASE_URL: process.env.DATABASE_URL, REDIS_MODE: "on" })).rejects.toThrow(/REDIS_URL/);
      } finally {
        await prisma.featureFlag.deleteMany({ where: { key: "infrastructure.redis" } });
      }
    });
  });
});

// The whole application, started with REDIS_MODE=off and REDIS_URL pointing at a closed port. A real
// Redis (the local Docker one) is watched from outside: it must see no connection and no command.
describe("Redis mode off: application (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let watcher: Redis;
  const sent: { to: string; subject: string }[] = [];
  const PASSWORD = "Passw0rd!2345";
  const EMAIL = "redis-off-login@example.com";
  const saved: Record<string, string | undefined> = {};

  let ip = 0;
  const post = (path: string, body: object) =>
    request(app.getHttpServer()).post(path).set("X-Forwarded-For", `10.9.${Math.floor(++ip / 250)}.${(ip % 250) + 1}`).send(body);
  const stat = async (field: string) => {
    const info = await watcher.info("stats");
    return Number(new RegExp(`${field}:(\\d+)`).exec(info)![1]);
  };

  beforeAll(async () => {
    for (const k of ["REDIS_MODE", "REDIS_URL"]) saved[k] = process.env[k];
    watcher = new Redis(saved.REDIS_URL ?? "redis://localhost:6380");
    process.env.REDIS_MODE = "off";
    process.env.REDIS_URL = "redis://127.0.0.1:1"; // nothing listens here
    jest.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailerService)
      .useValue({ send: async (to: string, subject: string) => void sent.push({ to, subject }) })
      .compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.getHttpAdapter().getInstance().set("trust proxy", true); // so each request below can carry its own client IP
    app.setGlobalPrefix("api");
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    const role = await prisma.role.findUniqueOrThrow({ where: { name: "member" } });
    await prisma.user.create({
      data: { firstName: "Off", lastName: "Mode", email: EMAIL, passwordHash: await bcrypt.hash(PASSWORD, 4), isApproved: true, emailVerified: true, roles: { create: { roleId: role.id } } },
    });
    await prisma.rateCounter.deleteMany({ where: { key: { startsWith: "login:fail:" } } });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    await prisma.rateCounter.deleteMany({ where: { key: { startsWith: "login:fail:" } } });
    await app.close();
    await watcher.quit();
    for (const k of Object.keys(saved)) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    jest.restoreAllMocks();
  });

  it("has no Redis client, runs the Postgres job driver, and reports Redis as off", async () => {
    expect(app.get(REDIS_CLIENT)).toBeNull();
    expect(app.get(JOB_DRIVER).kind).toBe("postgres");
    expect(app.get(COUNTERS)).toBeInstanceOf(PostgresCounters);
  });

  it("passes health", async () => {
    const res = await request(app.getHttpServer()).get("/api/health");
    expect(res.status).toBe(200);
  });

  it("sends zero Redis commands and opens no connection to Redis while it serves requests", async () => {
    const http = request(app.getHttpServer());
    await stat("total_commands_processed"); // warm-up read
    const base = await stat("total_commands_processed");
    const calibration = (await stat("total_commands_processed")) - base; // the cost of one INFO
    const connections = await stat("total_connections_received");
    const before = await stat("total_commands_processed");

    await http.get("/api/health");
    await http.get("/api/feature-flags");
    await http.post("/api/auth/login").send({ email: EMAIL, password: "wrong-password" });
    const ok = await http.post("/api/auth/login").send({ email: EMAIL, password: PASSWORD });
    expect(ok.status).toBe(200);
    await app.get(EmailQueueService).sendPasswordChangedNotice(EMAIL);
    await waitFor(() => sent.some((m) => m.to === EMAIL));
    await sleep(1500); // let the workers poll at least once

    const after = await stat("total_commands_processed");
    expect(after - before).toBe(calibration); // only our own INFO call
    expect(await stat("total_connections_received")).toBe(connections + 0);
  });

  it("signs in, locks the account after 5 wrong passwords for 15 minutes, and unlocks when the window ends", async () => {
    await prisma.rateCounter.deleteMany({ where: { key: { startsWith: "login:fail:" } } });
    for (let i = 0; i < 5; i++) expect((await post("/api/auth/login", { email: EMAIL, password: "nope-nope-1" })).status).toBe(401);
    expect((await post("/api/auth/login", { email: EMAIL, password: PASSWORD })).status).toBe(429); // even the right password
    const [row] = await prisma.rateCounter.findMany({ where: { key: { startsWith: "login:fail:" } } });
    const secondsLeft = (row!.expiresAt.getTime() - Date.now()) / 1000;
    expect(secondsLeft).toBeGreaterThan(14 * 60 - 5);
    expect(secondsLeft).toBeLessThanOrEqual(15 * 60 + 5);
    await prisma.rateCounter.deleteMany({ where: { key: row!.key } });
    expect((await post("/api/auth/login", { email: EMAIL, password: PASSWORD })).status).toBe(200);
  });

  it("queues an email through the Postgres queue and delivers it", async () => {
    sent.length = 0;
    await app.get(EmailQueueService).sendPasswordChangedNotice(EMAIL);
    await waitFor(() => sent.length === 1);
    expect(sent[0]!.to).toBe(EMAIL);
  });
});
