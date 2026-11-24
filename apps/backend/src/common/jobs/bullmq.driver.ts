import { Logger } from "@nestjs/common";
import { Queue, Worker, type BulkJobOptions, type Job, type JobsOptions, type JobSchedulerTemplateOptions } from "bullmq";
import type { JobCounts, JobDriver, JobHandler, JobOptions, JobQueue, JobTemplate, QueuedJob, WorkerSettings } from "./job.types";

// Redis-backed driver (Redis mode on): behaviour is exactly what the application did when it used
// @nestjs/bullmq directly. Queues and workers are created lazily, so nothing connects until a
// queue is first used or a processor is registered.
export class BullMqDriver implements JobDriver {
  readonly kind = "bullmq" as const;
  private readonly logger = new Logger("BullMqDriver");
  private readonly queues = new Map<string, BullMqQueue>();
  private readonly workers: Worker[] = [];

  constructor(private readonly options: { redisUrl: string; prefix?: string }) {}

  queue<T = unknown>(name: string): JobQueue<T> {
    let q = this.queues.get(name);
    if (!q) {
      q = new BullMqQueue(
        new Queue(name, { connection: { url: this.options.redisUrl }, ...(this.options.prefix ? { prefix: this.options.prefix } : {}) }),
      );
      this.queues.set(name, q);
    }
    return q as unknown as JobQueue<T>;
  }

  async startWorker(queueName: string, handler: JobHandler, settings: WorkerSettings): Promise<void> {
    const worker = new Worker(queueName, (job: Job) => handler.process(job as unknown as QueuedJob), {
      connection: { url: this.options.redisUrl },
      ...(this.options.prefix ? { prefix: this.options.prefix } : {}),
      ...settings,
    });
    worker.on("completed", (job) => handler.onCompleted?.(job as unknown as QueuedJob));
    worker.on("failed", (job, err) => {
      void Promise.resolve(handler.onFailed?.(job as unknown as QueuedJob | undefined, err)).catch((e: unknown) =>
        this.logger.warn(`onFailed handler threw: ${(e as Error).message}`),
      );
    });
    worker.on("stalled", (jobId) => handler.onStalled?.(jobId));
    worker.on("error", (err) => handler.onError?.(err));
    this.workers.push(worker);
  }

  async close(): Promise<void> {
    await Promise.allSettled(this.workers.map((w) => w.close()));
    await Promise.allSettled([...this.queues.values()].map((q) => q.inner.close()));
  }
}

class BullMqQueue implements JobQueue {
  constructor(readonly inner: Queue) {}

  get name() {
    return this.inner.name;
  }

  async add(name: string, data: unknown, opts?: JobOptions) {
    return (await this.inner.add(name, data, opts as JobsOptions)) as unknown as QueuedJob;
  }

  async addBulk(jobs: { name: string; data: unknown; opts?: JobOptions }[]) {
    return (await this.inner.addBulk(jobs as { name: string; data: unknown; opts?: BulkJobOptions }[])) as unknown as QueuedJob[];
  }

  async getJob(id: string) {
    return ((await this.inner.getJob(id)) ?? null) as unknown as QueuedJob | null;
  }

  async getState(id: string) {
    const job = await this.inner.getJob(id);
    if (!job) return "unknown" as const;
    const s = await job.getState();
    return s === "waiting" || s === "delayed" || s === "active" || s === "completed" || s === "failed" ? s : s === "prioritized" || s === "waiting-children" ? ("waiting" as const) : ("unknown" as const);
  }

  async promote(id: string) {
    await (await this.inner.getJob(id))?.promote();
  }

  async removeFinished(id: string) {
    const job = await this.inner.getJob(id);
    if (!job || !((await job.isFailed()) || (await job.isCompleted()))) return false;
    await job.remove();
    return true;
  }

  async counts(): Promise<JobCounts> {
    const c = await this.inner.getJobCounts("waiting", "delayed", "active", "failed");
    return { waiting: c.waiting ?? 0, delayed: c.delayed ?? 0, active: c.active ?? 0, failed: c.failed ?? 0 };
  }

  async schedule(id: string, everyMs: number, template: JobTemplate) {
    await this.inner.upsertJobScheduler(id, { every: everyMs }, { name: template.name, data: template.data, opts: template.opts as JobSchedulerTemplateOptions });
  }

  async obliterate() {
    await this.inner.obliterate({ force: true });
  }
}
