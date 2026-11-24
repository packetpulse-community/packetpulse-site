import { Logger } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { UnrecoverableError } from "bullmq";
import { randomUUID } from "node:crypto";
import type { PrismaService } from "../../prisma/prisma.service";
import type { JobCounts, JobDriver, JobHandler, JobOptions, JobQueue, JobState, JobTemplate, QueuedJob, WorkerSettings } from "./job.types";

// Postgres-backed driver (Redis mode off). It keeps the guarantees TASK-016 and TEST-009 ask for:
//  - a failed job retries with backoff (exponential: delay x 2^(tries-1), as BullMQ) and a job that
//    fails permanently (UnrecoverableError) is not retried;
//  - the same idempotency key on the same queue is one job (unique index, kept while the finished row is);
//  - concurrency and a start-rate limit per worker; a claimed row is locked with FOR UPDATE SKIP LOCKED,
//    so two instances never take the same job;
//  - a job whose lock lapsed (process died or hung) is reclaimed once, then failed, and the stalled
//    handler (log line and alert webhook) runs, as with BullMQ stalledInterval / maxStalledCount;
//  - delayed jobs (run_at) are rows, so they survive a restart.
// Idle cost: one cheap indexed claim query per queue every POLL_MIN_MS..POLL_MAX_MS (random), plus
// one stalled-job check per stalledInterval. A job added in this process wakes its worker at once.

export const POLL_MIN_MS = 15_000;
export const POLL_MAX_MS = 30_000;
const COMPLETED_KEEP_MS = 24 * 60 * 60 * 1000; // also the window in which a repeated key is ignored
const FAILED_KEEP_MS = 7 * 24 * 60 * 60 * 1000;
const RETRY_FLOOR_MS = 250;

// Postgres "timestamp without time zone" columns hold UTC (Prisma writes UTC), so compare with UTC now.
const NOW = Prisma.sql`timezone('utc', now())`;
const inMs = (ms: number) => Prisma.sql`(${NOW} + (${ms}::float8 * interval '1 millisecond'))`;

interface Row {
  id: string;
  queue: string;
  name: string;
  data: unknown;
  status: string;
  run_at: Date;
  attempts_made: number;
  max_attempts: number;
  backoff_type: string;
  backoff_delay_ms: number;
  stalled_count: number;
  idempotency_key: string | null;
  created_at: Date;
}

function toJob(r: Row): QueuedJob {
  return {
    id: r.idempotency_key ?? r.id,
    name: r.name,
    data: r.data,
    attemptsMade: r.attempts_made,
    opts: {
      attempts: r.max_attempts,
      backoff: { type: r.backoff_type as "exponential" | "fixed", delay: r.backoff_delay_ms },
      // The first delay (run_at is created_at + delay until the job has run once).
      ...(r.attempts_made === 0 && r.run_at > r.created_at ? { delay: r.run_at.getTime() - r.created_at.getTime() } : {}),
    },
  };
}

function isUnrecoverable(err: unknown) {
  return err instanceof UnrecoverableError || (err instanceof Error && err.name === "UnrecoverableError");
}

export class PostgresJobDriver implements JobDriver {
  readonly kind = "postgres" as const;
  private readonly logger = new Logger("PostgresJobDriver");
  private readonly workerId = randomUUID();
  private readonly queues = new Map<string, PgQueue>();
  private readonly loops = new Map<string, WorkerLoop>();
  private readonly timers = new Set<NodeJS.Timeout>();
  private closed = false;

  constructor(readonly prisma: PrismaService) {}

  queue<T = unknown>(name: string): JobQueue<T> {
    let q = this.queues.get(name);
    if (!q) {
      q = new PgQueue(this, name);
      this.queues.set(name, q);
    }
    return q as unknown as JobQueue<T>;
  }

  async startWorker(queueName: string, handler: JobHandler, settings: WorkerSettings): Promise<void> {
    if (this.loops.has(queueName)) throw new Error(`A worker for queue ${queueName} is already running`);
    const loop = new WorkerLoop(this, queueName, handler, settings, this.workerId);
    this.loops.set(queueName, loop);
    loop.start();
  }

  /** A job was added in this process: let its local worker look now instead of at the next poll. */
  notifyAdded(queue: string) {
    this.loops.get(queue)?.wake();
  }

  track(timer: NodeJS.Timeout) {
    timer.unref?.();
    this.timers.add(timer);
    return timer;
  }

  get isClosed() {
    return this.closed;
  }

  async close(): Promise<void> {
    this.closed = true;
    for (const t of this.timers) {
      clearInterval(t);
      clearTimeout(t);
    }
    this.timers.clear();
    await Promise.allSettled([...this.loops.values()].map((l) => l.stop()));
  }
}

class PgQueue implements JobQueue {
  constructor(
    private readonly driver: PostgresJobDriver,
    readonly name: string,
  ) {}

  private get db() {
    return this.driver.prisma;
  }

  async add(name: string, data: unknown, opts: JobOptions = {}): Promise<QueuedJob> {
    const attempts = Math.max(1, opts.attempts ?? 1);
    const backoff = opts.backoff ?? { type: "exponential" as const, delay: 0 };
    const key = opts.jobId ?? null;
    const delay = Math.max(0, opts.delay ?? 0);
    const inserted = await this.db.$queryRaw<Row[]>`
      INSERT INTO background_jobs (id, queue, name, data, status, run_at, max_attempts, backoff_type, backoff_delay_ms, idempotency_key)
      VALUES (${randomUUID()}, ${this.name}, ${name}, ${JSON.stringify(data ?? null)}::jsonb, 'waiting', ${inMs(delay)}, ${attempts},
              ${backoff.type}, ${Math.round(backoff.delay)}, ${key})
      ON CONFLICT (queue, idempotency_key) DO NOTHING
      RETURNING *`;
    if (inserted[0]) {
      if (delay === 0) this.driver.notifyAdded(this.name);
      return toJob(inserted[0]);
    }
    // Same key already queued or recently finished: that job is the answer, nothing new runs.
    const existing = await this.db.$queryRaw<Row[]>`SELECT * FROM background_jobs WHERE queue = ${this.name} AND idempotency_key = ${key}`;
    return toJob(existing[0]!);
  }

  async addBulk(jobs: { name: string; data: unknown; opts?: JobOptions }[]): Promise<QueuedJob[]> {
    const out: QueuedJob[] = [];
    for (const j of jobs) out.push(await this.add(j.name, j.data, j.opts));
    return out;
  }

  async getJob(id: string): Promise<QueuedJob | null> {
    const rows = await this.db.$queryRaw<Row[]>`
      SELECT * FROM background_jobs WHERE queue = ${this.name} AND (idempotency_key = ${id} OR id = ${id}) LIMIT 1`;
    return rows[0] ? toJob(rows[0]) : null;
  }

  async getState(id: string): Promise<JobState> {
    const rows = await this.db.$queryRaw<{ status: string; delayed: boolean }[]>`
      SELECT status, run_at > ${NOW} AS delayed FROM background_jobs WHERE queue = ${this.name} AND (idempotency_key = ${id} OR id = ${id}) LIMIT 1`;
    const r = rows[0];
    if (!r) return "unknown";
    return r.status === "waiting" && r.delayed ? "delayed" : (r.status as JobState);
  }

  async promote(id: string): Promise<void> {
    await this.db.$executeRaw`
      UPDATE background_jobs SET run_at = ${NOW} WHERE queue = ${this.name} AND (idempotency_key = ${id} OR id = ${id}) AND status = 'waiting'`;
    this.driver.notifyAdded(this.name);
  }

  async removeFinished(id: string): Promise<boolean> {
    const n = await this.db.$executeRaw`
      DELETE FROM background_jobs WHERE queue = ${this.name} AND (idempotency_key = ${id} OR id = ${id}) AND status IN ('completed', 'failed')`;
    return n > 0;
  }

  async counts(): Promise<JobCounts> {
    const rows = await this.db.$queryRaw<{ waiting: bigint; delayed: bigint; active: bigint; failed: bigint }[]>`
      SELECT
        count(*) FILTER (WHERE status = 'waiting' AND run_at <= ${NOW}) AS waiting,
        count(*) FILTER (WHERE status = 'waiting' AND run_at > ${NOW}) AS delayed,
        count(*) FILTER (WHERE status = 'active') AS active,
        count(*) FILTER (WHERE status = 'failed') AS failed
      FROM background_jobs WHERE queue = ${this.name}`;
    const r = rows[0]!;
    return { waiting: Number(r.waiting), delayed: Number(r.delayed), active: Number(r.active), failed: Number(r.failed) };
  }

  // In-process timer + advisory lock + a key per period: with several instances exactly one row is
  // inserted for each period, and the row is then claimed like any other job.
  async schedule(id: string, everyMs: number, template: JobTemplate): Promise<void> {
    const tick = async () => {
      if (this.driver.isClosed) return;
      try {
        const period = Math.floor(Date.now() / everyMs);
        await this.db.$transaction(async (tx) => {
          const lock = await tx.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_xact_lock(hashtext(${`pp-sched:${this.name}:${id}`})) AS locked`;
          if (!lock[0]?.locked) return;
          const opts = template.opts ?? {};
          await tx.$executeRaw`
            INSERT INTO background_jobs (id, queue, name, data, status, run_at, max_attempts, backoff_type, backoff_delay_ms, idempotency_key)
            VALUES (${randomUUID()}, ${this.name}, ${template.name}, ${JSON.stringify(template.data ?? null)}::jsonb, 'waiting', ${NOW},
                    ${Math.max(1, opts.attempts ?? 1)}, 'exponential', ${Math.round(opts.backoff?.delay ?? 0)}, ${`sched:${id}:${period}`})
            ON CONFLICT (queue, idempotency_key) DO NOTHING`;
        });
        this.driver.notifyAdded(this.name);
      } catch (err) {
        new Logger("PostgresJobDriver").warn(`Scheduler ${this.name}/${id} tick failed: ${(err as Error).message}`);
      }
    };
    this.driver.track(setInterval(() => void tick(), everyMs));
    await tick();
  }

  async obliterate(): Promise<void> {
    await this.db.$executeRaw`DELETE FROM background_jobs WHERE queue = ${this.name}`;
  }
}

class WorkerLoop {
  private readonly concurrency: number;
  private readonly lockMs: number;
  private readonly stalledEveryMs: number;
  private readonly maxStalled: number;
  private readonly active = new Set<Promise<void>>();
  private readonly starts: number[] = [];
  private timer: NodeJS.Timeout | null = null;
  private maintenanceTimer: NodeJS.Timeout | null = null;
  private ticking = false;
  private again = false;
  private stopped = false;
  private readonly logger = new Logger("PostgresJobWorker");

  constructor(
    private readonly driver: PostgresJobDriver,
    private readonly queue: string,
    private readonly handler: JobHandler,
    private readonly settings: WorkerSettings,
    private readonly workerId: string,
  ) {
    this.concurrency = Math.max(1, settings.concurrency ?? 1);
    this.lockMs = settings.lockDuration ?? 30_000;
    this.stalledEveryMs = settings.stalledInterval ?? 30_000;
    this.maxStalled = settings.maxStalledCount ?? 1;
  }

  private get db() {
    return this.driver.prisma;
  }

  start() {
    // First look soon after boot (jittered so instances do not line up), then every 15-30 s.
    this.schedule(500 + Math.random() * 1500);
    this.maintenanceTimer = this.driver.track(setInterval(() => void this.maintain(), this.stalledEveryMs));
  }

  async stop() {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    if (this.maintenanceTimer) clearInterval(this.maintenanceTimer);
    // Let running jobs finish, but never hold shutdown for long.
    await Promise.race([Promise.allSettled([...this.active]), new Promise((r) => setTimeout(r, 5000).unref?.())]);
  }

  wake() {
    if (this.stopped) return;
    if (this.ticking) {
      this.again = true;
      return;
    }
    this.schedule(0);
  }

  private schedule(ms: number) {
    if (this.stopped) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.tick(), Math.max(0, ms));
    this.timer.unref?.();
  }

  private idleDelay() {
    return POLL_MIN_MS + Math.random() * (POLL_MAX_MS - POLL_MIN_MS);
  }

  private async tick() {
    if (this.stopped || this.ticking) return;
    this.ticking = true;
    let next = this.idleDelay();
    try {
      let free = this.concurrency - this.active.size;
      if (this.settings.limiter) {
        const { max, duration } = this.settings.limiter;
        const cutoff = Date.now() - duration;
        while (this.starts.length > 0 && this.starts[0]! <= cutoff) this.starts.shift();
        const allowed = max - this.starts.length;
        if (allowed <= 0) {
          next = Math.max(RETRY_FLOOR_MS, this.starts[0]! + duration - Date.now());
          free = 0;
        } else free = Math.min(free, allowed);
      }
      if (free > 0) {
        const rows = await this.claim(free);
        for (const row of rows) this.launch(row);
        if (rows.length === free && free > 0) next = 0; // there may be more waiting
        else if (rows.length < free) {
          const wait = await this.msUntilNextJob();
          if (wait !== null) next = Math.min(next, Math.max(RETRY_FLOOR_MS, wait));
        }
        if (this.settings.limiter && rows.length > 0 && next === 0) next = RETRY_FLOOR_MS;
      } else if (this.active.size >= this.concurrency) {
        next = this.idleDelay(); // a finishing job wakes the loop
      }
    } catch (err) {
      this.handler.onError?.(err as Error);
    } finally {
      this.ticking = false;
    }
    if (this.again) {
      this.again = false;
      next = 0;
    }
    this.schedule(next);
  }

  private async claim(limit: number): Promise<Row[]> {
    return this.db.$queryRaw<Row[]>`
      UPDATE background_jobs SET status = 'active', locked_at = ${NOW}, locked_by = ${this.workerId}
      WHERE id IN (
        SELECT id FROM background_jobs
        WHERE queue = ${this.queue} AND status = 'waiting' AND run_at <= ${NOW}
        ORDER BY run_at, created_at
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING *`;
  }

  private async msUntilNextJob(): Promise<number | null> {
    const rows = await this.db.$queryRaw<{ ms: number | null }[]>`
      SELECT (extract(epoch FROM (min(run_at) - ${NOW})) * 1000)::float8 AS ms
      FROM background_jobs WHERE queue = ${this.queue} AND status = 'waiting'`;
    const ms = rows[0]?.ms;
    return ms === null || ms === undefined ? null : ms;
  }

  private launch(row: Row) {
    this.starts.push(Date.now());
    const p = this.run(row).finally(() => {
      this.active.delete(p);
      this.wake(); // a slot is free: look for the next job
    });
    this.active.add(p);
  }

  private async run(row: Row) {
    const job = toJob(row);
    const renew = setInterval(() => {
      this.db.$executeRaw`UPDATE background_jobs SET locked_at = ${NOW} WHERE id = ${row.id} AND locked_by = ${this.workerId}`.catch(() => undefined);
    }, Math.max(1000, this.lockMs / 2));
    renew.unref?.();
    try {
      await this.handler.process(job);
    } catch (err) {
      clearInterval(renew);
      await this.fail(row, job, err instanceof Error ? err : new Error(String(err)));
      return;
    }
    clearInterval(renew);
    try {
      await this.db.$executeRaw`
        UPDATE background_jobs SET status = 'completed', attempts_made = attempts_made + 1, locked_at = NULL, locked_by = NULL,
               finished_at = ${NOW}, expires_at = ${inMs(COMPLETED_KEEP_MS)}
        WHERE id = ${row.id} AND locked_by = ${this.workerId}`;
    } catch (err) {
      this.handler.onError?.(err as Error);
    }
    try {
      this.handler.onCompleted?.({ ...job, attemptsMade: row.attempts_made + 1 });
    } catch (err) {
      this.logger.warn(`onCompleted handler threw: ${(err as Error).message}`);
    }
  }

  private async fail(row: Row, job: QueuedJob, error: Error) {
    const made = row.attempts_made + 1;
    const final = isUnrecoverable(error) || made >= row.max_attempts;
    const wait = row.backoff_type === "fixed" ? row.backoff_delay_ms : row.backoff_delay_ms * 2 ** (made - 1);
    try {
      if (final) {
        await this.db.$executeRaw`
          UPDATE background_jobs SET status = 'failed', attempts_made = ${made}, last_error = ${error.message.slice(0, 500)},
                 locked_at = NULL, locked_by = NULL, finished_at = ${NOW}, expires_at = ${inMs(FAILED_KEEP_MS)}
          WHERE id = ${row.id} AND locked_by = ${this.workerId}`;
      } else {
        await this.db.$executeRaw`
          UPDATE background_jobs SET status = 'waiting', attempts_made = ${made}, last_error = ${error.message.slice(0, 500)},
                 locked_at = NULL, locked_by = NULL, run_at = ${inMs(wait)}
          WHERE id = ${row.id} AND locked_by = ${this.workerId}`;
      }
    } catch (err) {
      this.handler.onError?.(err as Error);
    }
    try {
      await this.handler.onFailed?.({ ...job, attemptsMade: made }, error);
    } catch (err) {
      this.logger.warn(`onFailed handler threw: ${(err as Error).message}`);
    }
  }

  // Stalled-job reclaim (TASK-016: "a stalled job raises an alert") plus removal of finished rows past
  // their retention. A job whose lock is older than lockDuration is put back once; after maxStalledCount
  // it is failed. Either way the stalled handler runs, which logs the alert line and calls the webhook.
  private async maintain() {
    if (this.stopped) return;
    try {
      const reclaimed = await this.db.$queryRaw<{ id: string; idempotency_key: string | null; status: string; name: string; data: unknown; attempts_made: number; max_attempts: number }[]>`
        UPDATE background_jobs SET
          stalled_count = stalled_count + 1,
          status = CASE WHEN stalled_count + 1 > ${this.maxStalled} THEN 'failed' ELSE 'waiting' END,
          run_at = ${NOW}, locked_at = NULL, locked_by = NULL,
          last_error = CASE WHEN stalled_count + 1 > ${this.maxStalled} THEN 'job stalled more than allowable limit' ELSE last_error END,
          finished_at = CASE WHEN stalled_count + 1 > ${this.maxStalled} THEN ${NOW} ELSE NULL END,
          expires_at = CASE WHEN stalled_count + 1 > ${this.maxStalled} THEN ${inMs(FAILED_KEEP_MS)} ELSE NULL END
        WHERE queue = ${this.queue} AND status = 'active' AND locked_at < ${inMs(-this.lockMs)}
        RETURNING id, idempotency_key, status, name, data, attempts_made, max_attempts`;
      for (const r of reclaimed) {
        this.handler.onStalled?.(r.idempotency_key ?? r.id);
        if (r.status === "failed") {
          await this.handler.onFailed?.(
            { id: r.idempotency_key ?? r.id, name: r.name, data: r.data, attemptsMade: r.attempts_made, opts: { attempts: r.max_attempts } },
            new Error("job stalled more than allowable limit"),
          );
        }
      }
      if (reclaimed.length > 0) this.wake();
      await this.db.$executeRaw`DELETE FROM background_jobs WHERE expires_at IS NOT NULL AND expires_at < ${NOW} AND queue = ${this.queue}`;
    } catch (err) {
      this.handler.onError?.(err as Error);
    }
  }
}
