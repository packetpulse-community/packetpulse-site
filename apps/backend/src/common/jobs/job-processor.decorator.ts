import { SetMetadata } from "@nestjs/common";
import type { WorkerSettings } from "./job.types";

export const JOB_PROCESSOR_METADATA = "packetpulse:job-processor";

export interface JobProcessorMetadata {
  queue: string;
  settings: WorkerSettings;
}

/** Marks a provider as the worker of a queue. Replaces @Processor from @nestjs/bullmq. */
export const JobProcessor = (queue: string, settings: WorkerSettings = {}) =>
  SetMetadata(JOB_PROCESSOR_METADATA, { queue, settings } satisfies JobProcessorMetadata);
