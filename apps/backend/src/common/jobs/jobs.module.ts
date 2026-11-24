import { Global, Inject, Injectable, Logger, Module, OnApplicationBootstrap, OnApplicationShutdown, type DynamicModule } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DiscoveryModule, DiscoveryService, Reflector } from "@nestjs/core";
import { PrismaService } from "../../prisma/prisma.service";
import { REDIS_MODE, type RedisModeInfo } from "../redis/redis-mode";
import { BullMqDriver } from "./bullmq.driver";
import { PostgresJobDriver } from "./postgres.driver";
import { JOB_PROCESSOR_METADATA, type JobProcessorMetadata } from "./job-processor.decorator";
import type { JobDriver, JobHandler, JobQueue } from "./job.types";

export const JOB_DRIVER = Symbol("JOB_DRIVER");

export const getJobQueueToken = (name: string) => `JobQueue:${name}`;
export const InjectJobQueue = (name: string) => Inject(getJobQueueToken(name));

// Starts a worker for every provider marked @JobProcessor, once the application has booted. With
// Redis off these are Postgres workers; no BullMQ Worker is ever created.
@Injectable()
class JobWorkerRegistry implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger("JobWorkerRegistry");

  constructor(
    @Inject(JOB_DRIVER) private readonly driver: JobDriver,
    private readonly discovery: DiscoveryService,
    private readonly reflector: Reflector,
  ) {}

  async onApplicationBootstrap() {
    for (const wrapper of this.discovery.getProviders()) {
      const instance = wrapper.instance as JobHandler | undefined;
      if (!instance || !wrapper.metatype) continue;
      const meta = this.reflector.get<JobProcessorMetadata | undefined>(JOB_PROCESSOR_METADATA, wrapper.metatype);
      if (!meta) continue;
      await this.driver.startWorker(meta.queue, bind(instance), meta.settings);
      this.logger.log(`Worker started: ${meta.queue} (${this.driver.kind})`);
    }
  }

  async onApplicationShutdown() {
    await this.driver.close();
  }
}

// Handlers are called as methods of the processor instance (they use `this`).
function bind(h: JobHandler): JobHandler {
  return {
    process: (job) => h.process(job),
    onCompleted: h.onCompleted ? (job) => h.onCompleted!(job) : undefined,
    onFailed: h.onFailed ? (job, err) => h.onFailed!(job, err) : undefined,
    onStalled: h.onStalled ? (id) => h.onStalled!(id) : undefined,
    onError: h.onError ? (err) => h.onError!(err) : undefined,
  };
}

export interface JobsCoreOptions {
  /** BullMQ key prefix (tests use an isolated one). Default: BullMQ's own. */
  prefix?: string;
  /** Overrides REDIS_URL (tests). */
  redisUrl?: string;
}

// The one place that chooses the driver, from the Redis mode the process booted with.
@Global()
@Module({})
export class JobsCoreModule {
  static forRoot(options: JobsCoreOptions = {}): DynamicModule {
    return {
      module: JobsCoreModule,
      imports: [DiscoveryModule],
      providers: [
        {
          provide: JOB_DRIVER,
          inject: [REDIS_MODE, ConfigService, PrismaService],
          useFactory: (mode: RedisModeInfo, config: ConfigService, prisma: PrismaService): JobDriver =>
            mode.mode === "on"
              ? new BullMqDriver({
                  redisUrl: options.redisUrl ?? config.get<string>("REDIS_URL")!,
                  prefix: options.prefix ?? config.get<string>("QUEUE_PREFIX"),
                })
              : new PostgresJobDriver(prisma),
        },
        JobWorkerRegistry,
      ],
      exports: [JOB_DRIVER],
    };
  }
}

// A feature module lists the queues it produces to or processes: JobQueuesModule.register(["email"]).
@Module({})
export class JobQueuesModule {
  static register(...names: string[]): DynamicModule {
    const providers = names.map((name) => ({
      provide: getJobQueueToken(name),
      inject: [JOB_DRIVER],
      useFactory: (driver: JobDriver): JobQueue => driver.queue(name),
    }));
    return { module: JobQueuesModule, providers, exports: providers.map((p) => p.provide) };
  }
}
