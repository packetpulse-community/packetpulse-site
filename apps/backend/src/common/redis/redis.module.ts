import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Redis from "ioredis";
import { REDIS_CLIENT } from "./redis.constants";
import { REDIS_MODE, type RedisModeInfo } from "./redis-mode";
import { RealtimeEmitterService } from "../realtime/realtime-emitter.service";
import { RedisLifecycleService } from "./redis-lifecycle.service";
import { COUNTERS, PostgresCounters, RedisCounters } from "../counters/counters";
import {
  EVENT_BUS,
  InProcessEventBus,
  MemoryPresenceStore,
  PRESENCE_STORE,
  RedisEventBus,
  RedisPresenceStore,
} from "../realtime/event-bus";
import { PrismaService } from "../../prisma/prisma.service";

// Every Redis concern sits behind an interface with two drivers: JobQueue (common/jobs), Counters,
// EventBus and PresenceStore. Redis mode on = Redis drivers, exactly as before. Redis mode off = no
// client, no connection, no command: Postgres counters and jobs, in-process realtime.
@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [REDIS_MODE, ConfigService],
      useFactory: (mode: RedisModeInfo, config: ConfigService) =>
        mode.mode === "on" ? new Redis(config.get<string>("REDIS_URL")!, { maxRetriesPerRequest: null }) : null,
    },
    {
      provide: COUNTERS,
      inject: [REDIS_CLIENT, PrismaService],
      useFactory: (redis: Redis | null, prisma: PrismaService) => (redis ? new RedisCounters(redis) : new PostgresCounters(prisma)),
    },
    {
      provide: EVENT_BUS,
      inject: [REDIS_CLIENT],
      useFactory: (redis: Redis | null) => (redis ? new RedisEventBus(redis) : new InProcessEventBus()),
    },
    {
      provide: PRESENCE_STORE,
      inject: [REDIS_CLIENT],
      useFactory: (redis: Redis | null) => (redis ? new RedisPresenceStore(redis) : new MemoryPresenceStore()),
    },
    RealtimeEmitterService,
    RedisLifecycleService,
  ],
  exports: [REDIS_CLIENT, COUNTERS, EVENT_BUS, PRESENCE_STORE, RealtimeEmitterService],
})
export class RedisModule {}
