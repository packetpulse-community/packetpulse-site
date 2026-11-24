import { Global, Module, type DynamicModule, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaClient } from "@prisma/client";

// Owner request 24 Nov 2026 (docs/ops/redis-usage.md): production can run with Redis OFF. The mode is
// decided once, at backend start, never hot-switched:
//   1. REDIS_MODE=on|off in the environment wins;
//   2. else the database flag `infrastructure.redis` (feature_flags table; a missing row = on);
//   3. else on (today's behaviour).
// The page in the admin app shows the mode this process booted with (current) next to what the flag
// says now (pending); a change applies after the next restart.

export type RedisMode = "on" | "off";
export type RedisModeSource = "env" | "flag" | "default";

export interface RedisModeInfo {
  mode: RedisMode;
  source: RedisModeSource;
}

export const REDIS_MODE = Symbol("REDIS_MODE");
export const REDIS_MODE_FLAG_KEY = "infrastructure.redis";

const logger = new Logger("RedisMode");

/** Reads the stored flag with a short-lived database client (the app's PrismaService is not up yet). */
async function readStoredFlag(databaseUrl: string | undefined): Promise<boolean | null> {
  if (!databaseUrl) return null;
  const client = new PrismaClient({ datasources: { db: { url: databaseUrl } }, log: [] });
  try {
    const rows = await client.$queryRaw<{ enabled: boolean }[]>`SELECT enabled FROM feature_flags WHERE key = ${REDIS_MODE_FLAG_KEY}`;
    return rows.length > 0 ? rows[0]!.enabled : null;
  } catch (err) {
    // Table missing (migration not applied yet) or database down: keep today's behaviour.
    logger.warn(`Redis mode flag not readable, defaulting to on: ${(err as Error).message}`);
    return null;
  } finally {
    await client.$disconnect().catch(() => undefined);
  }
}

export async function resolveRedisMode(env: { REDIS_MODE?: string; DATABASE_URL?: string; REDIS_URL?: string }): Promise<RedisModeInfo> {
  let info: RedisModeInfo;
  if (env.REDIS_MODE === "on" || env.REDIS_MODE === "off") {
    info = { mode: env.REDIS_MODE, source: "env" };
  } else {
    const stored = await readStoredFlag(env.DATABASE_URL);
    info = stored === null ? { mode: "on", source: "default" } : { mode: stored ? "on" : "off", source: "flag" };
  }
  if (info.mode === "on" && !env.REDIS_URL) {
    throw new Error("Redis mode is on but REDIS_URL is not set. Set REDIS_URL, or set REDIS_MODE=off to run without Redis.");
  }
  logger.log(`Redis mode: ${info.mode} (from ${info.source})`);
  return info;
}

// Global so every module can read the mode. forRoot(info) pins it (tests); without it the mode is
// resolved from the environment and the database when the application starts.
@Global()
@Module({})
export class RedisModeModule {
  static forRoot(pinned?: RedisModeInfo): DynamicModule {
    return {
      module: RedisModeModule,
      providers: [
        {
          provide: REDIS_MODE,
          inject: [ConfigService],
          useFactory: async (config: ConfigService): Promise<RedisModeInfo> =>
            pinned ??
            resolveRedisMode({
              REDIS_MODE: config.get<string>("REDIS_MODE"),
              DATABASE_URL: config.get<string>("DATABASE_URL"),
              REDIS_URL: config.get<string>("REDIS_URL"),
            }),
        },
      ],
      exports: [REDIS_MODE],
    };
  }
}
