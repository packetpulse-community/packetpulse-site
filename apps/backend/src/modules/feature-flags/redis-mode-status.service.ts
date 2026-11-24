import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { QueueDepth, RedisModeStatus } from "@packetpulse/types";
import { JOB_DRIVER, type JobDriver } from "../../common/jobs";
import { REDIS_MODE, type RedisModeInfo } from "../../common/redis/redis-mode";
import { FeatureFlagsService } from "./feature-flags.service";
import { EMAIL_QUEUE, FANOUT_QUEUE } from "../notifications/infrastructure/queue/queue-config";
import { DATA_RIGHTS_QUEUE } from "../data-rights/application/data-rights.constants";
import { RESUME_QUEUE } from "../resumes/application/resumes.constants";
import { ASSESSMENT_QUEUE } from "../quizzes/application/assessment-expiry.constants";

export const ALL_QUEUES = [EMAIL_QUEUE, FANOUT_QUEUE, DATA_RIGHTS_QUEUE, RESUME_QUEUE, ASSESSMENT_QUEUE];

// What the Redis switch page shows: the mode this process booted with, the mode the switch holds now,
// and how many jobs are waiting or delayed in each queue (so staff can see what a switch would affect).
@Injectable()
export class RedisModeStatusService {
  constructor(
    @Inject(REDIS_MODE) private readonly mode: RedisModeInfo,
    @Inject(JOB_DRIVER) private readonly driver: JobDriver,
    private readonly flags: FeatureFlagsService,
    private readonly config: ConfigService,
  ) {}

  async status(): Promise<RedisModeStatus> {
    const flag = (await this.flags.listAdmin()).find((f) => f.key === "infrastructure.redis")!;
    const envMode = this.config.get<string>("REDIS_MODE");
    const envOverride = envMode === "on" || envMode === "off";
    const pendingMode = envOverride ? (envMode as "on" | "off") : flag.enabled ? "on" : "off";
    const queues: QueueDepth[] = [];
    for (const name of ALL_QUEUES) {
      try {
        queues.push({ queue: name, ...(await this.driver.queue(name).counts()) });
      } catch {
        queues.push({ queue: name, waiting: 0, delayed: 0, active: 0, failed: 0 });
      }
    }
    return {
      current: this.mode,
      pending: { mode: pendingMode, updatedAt: flag.updatedAt, updatedBy: flag.updatedBy },
      envOverride,
      driver: this.driver.kind,
      restartRequired: pendingMode !== this.mode.mode,
      queues,
      openJobs: queues.reduce((n, q) => n + q.waiting + q.delayed + q.active, 0),
    };
  }
}
