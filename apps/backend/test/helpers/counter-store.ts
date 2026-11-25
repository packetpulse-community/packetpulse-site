import type { INestApplication } from "@nestjs/common";
import type Redis from "ioredis";
import { REDIS_CLIENT } from "../../src/common/redis/redis.constants";
import { COUNTERS, type Counters } from "../../src/common/counters/counters";
import { PrismaService } from "../../src/prisma/prisma.service";

// Test access to the lockout and email-code counters in whichever Redis mode the app booted with
// (REDIS_MODE=off reads and writes the rate_counters table, otherwise Redis).
export function counterStore(app: INestApplication) {
  const redis = app.get<Redis | null>(REDIS_CLIENT);
  const prisma = app.get(PrismaService);
  const counters = app.get<Counters>(COUNTERS);
  return {
    async keys(prefix: string): Promise<string[]> {
      if (redis) return redis.keys(`${prefix}*`);
      return (await prisma.rateCounter.findMany({ where: { key: { startsWith: prefix } }, select: { key: true } })).map((r) => r.key);
    },
    async del(...keys: string[]) {
      if (keys.length === 0) return;
      if (redis) await redis.del(...keys);
      else await prisma.rateCounter.deleteMany({ where: { key: { in: keys } } });
    },
    ttl: (key: string) => counters.ttl(key),
    /** Sets a counter to `value` for `seconds`. */
    async set(key: string, value: number, seconds: number) {
      if (redis) await redis.set(key, String(value), "EX", seconds);
      else await prisma.rateCounter.upsert({ where: { key }, update: { value, expiresAt: new Date(Date.now() + seconds * 1000) }, create: { key, value, expiresAt: new Date(Date.now() + seconds * 1000) } });
    },
  };
}
