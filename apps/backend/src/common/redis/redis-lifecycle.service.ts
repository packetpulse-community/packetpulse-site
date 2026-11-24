import { Inject, Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import type Redis from "ioredis";
import { REDIS_CLIENT } from "./redis.constants";
import { COUNTERS, PostgresCounters, type Counters } from "../counters/counters";
import { EVENT_BUS, type EventBus } from "../realtime/event-bus";

// Raw clients and drivers returned from a useFactory have no lifecycle hooks of their own, so the
// connection (and, in tests, the whole process) would hang open. This closes them on module destroy.
@Injectable()
export class RedisLifecycleService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisLifecycleService.name);

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis | null,
    @Inject(EVENT_BUS) private readonly bus: EventBus,
    @Inject(COUNTERS) private readonly counters: Counters,
  ) {}

  async onModuleDestroy() {
    if (this.counters instanceof PostgresCounters) this.counters.close();
    await this.bus.close();
    if (!this.redis) return;
    try {
      await this.redis.quit();
    } catch (err) {
      this.logger.warn("Error closing Redis connection", err as Error);
    }
  }
}
