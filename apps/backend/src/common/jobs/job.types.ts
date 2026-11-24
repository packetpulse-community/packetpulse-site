// The queue abstraction every producer and processor uses (TASK-016). Two drivers implement it:
// BullMQ on Redis (Redis mode on) and a Postgres table (Redis mode off). Business code never
// imports bullmq directly. The shapes below are the subset of BullMQ that this codebase uses, so
// call sites read the same as before.

export interface JobBackoff {
  type: "exponential" | "fixed";
  delay: number;
}

export interface JobOptions {
  /** Total tries including the first. */
  attempts?: number;
  backoff?: JobBackoff;
  /** Delay before the first run, in ms. A delayed job survives a restart in both drivers. */
  delay?: number;
  /** Idempotency key: adding the same key twice to the same queue runs the job once. */
  jobId?: string;
  /** Retention of finished jobs; also the window in which a repeated jobId is ignored. */
  removeOnComplete?: boolean | { age?: number; count?: number };
  removeOnFail?: boolean | { age?: number; count?: number };
}

export interface QueuedJob<T = unknown> {
  id?: string;
  name: string;
  data: T;
  /** Tries finished so far. During process() it is the number of earlier tries. */
  attemptsMade: number;
  opts: { attempts?: number; backoff?: JobBackoff; delay?: number };
}

export type JobState = "waiting" | "delayed" | "active" | "completed" | "failed" | "unknown";

export interface JobCounts {
  waiting: number;
  delayed: number;
  active: number;
  failed: number;
}

export interface JobTemplate<T = unknown> {
  name: string;
  data: T;
  opts?: JobOptions;
}

export interface JobQueue<T = unknown> {
  readonly name: string;
  add(name: string, data: T, opts?: JobOptions): Promise<QueuedJob<T>>;
  addBulk(jobs: { name: string; data: T; opts?: JobOptions }[]): Promise<QueuedJob<T>[]>;
  /** A job by its idempotency key or id; null when unknown or already removed. */
  getJob(id: string): Promise<QueuedJob<T> | null>;
  counts(): Promise<JobCounts>;
  /** waiting | delayed | active | completed | failed, or "unknown" for a job that is not there. */
  getState(id: string): Promise<JobState>;
  /** Makes a delayed job due now (tests, and an operator ending a quiet-hours delay early). */
  promote(id: string): Promise<void>;
  /** Deletes the job only when it has finished (completed or failed), so its key can be queued again. */
  removeFinished(id: string): Promise<boolean>;
  /**
   * Runs `template` every `everyMs`. Registering the same id again updates it, and only one
   * instance runs each period (BullMQ scheduler / Postgres advisory lock + period key).
   */
  schedule(id: string, everyMs: number, template: JobTemplate<T>): Promise<void>;
  /** Removes every job of this queue. Tests only. */
  obliterate(): Promise<void>;
}

export interface WorkerSettings {
  concurrency?: number;
  /** At most `max` job starts per `duration` ms (this process). */
  limiter?: { max: number; duration: number };
  lockDuration?: number;
  stalledInterval?: number;
  maxStalledCount?: number;
  /** BullMQ only: how long a blocked worker waits before checking again (ms). */
  drainDelay?: number;
}

/** A processor class implements these; every handler except process() is optional. */
export interface JobHandler<T = unknown> {
  process(job: QueuedJob<T>): Promise<unknown>;
  onCompleted?(job: QueuedJob<T>): void;
  /** Called after every failed try: attemptsMade already counts it. */
  onFailed?(job: QueuedJob<T> | undefined, error: Error): void | Promise<void>;
  onStalled?(jobId: string): void;
  onError?(error: Error): void;
}

export interface JobDriver {
  readonly kind: "bullmq" | "postgres";
  queue<T = unknown>(name: string): JobQueue<T>;
  startWorker(queueName: string, handler: JobHandler, settings: WorkerSettings): Promise<void>;
  /** Tells local workers of a queue that a job was added (Postgres driver: skip the poll wait). */
  close(): Promise<void>;
}
