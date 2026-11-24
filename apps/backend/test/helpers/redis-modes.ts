import { Global, Module, type DynamicModule, type Provider } from "@nestjs/common";
import { JobQueuesModule, JobsCoreModule } from "../../src/common/jobs";
import { RedisModeModule, type RedisMode } from "../../src/common/redis/redis-mode";

// The queue suites run in both Redis modes (owner request 24 Nov 2026): "on" = BullMQ on the local
// Docker Redis, "off" = the Postgres job driver with no Redis at all.
export const REDIS_MODES: RedisMode[] = ["on", "off"];

/**
 * Modules that give a hand-built testing module its queues, as production wires them. `globals` are the
 * providers the job driver needs (PrismaService, ConfigService): imported modules cannot see the root
 * module's own providers, so they are exported from a global module instead.
 */
export function jobInfraImports(mode: RedisMode, opts: { prefix: string; queues: string[]; globals: Provider[] }): DynamicModule[] {
  @Global()
  @Module({ providers: opts.globals, exports: opts.globals as never[] })
  class TestGlobals {}
  return [
    { module: TestGlobals },
    RedisModeModule.forRoot({ mode, source: "env" }),
    JobsCoreModule.forRoot({ prefix: opts.prefix, redisUrl: process.env.REDIS_URL }),
    JobQueuesModule.register(...opts.queues),
  ];
}
