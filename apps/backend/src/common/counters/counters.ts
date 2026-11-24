import { Logger } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type Redis from "ioredis";
import type { PrismaService } from "../../prisma/prisma.service";

export const COUNTERS = Symbol("COUNTERS");

// Counters with an expiry: sign-in lockout (login:fail:*), reset-code lockout (pwreset:fail:*),
// email-code lockout, resend cap and cooldown (emailcode:*). SEC-06, PRD-001, Doc 1 s10.9. Redis
// drivers keep the exact commands used before; the Postgres driver is for Redis mode off.
export interface Counters {
  /** Adds 1. A new or expired counter starts at 1 and lives `ttlSeconds`; an existing one keeps its expiry. Returns the new value. */
  increment(key: string, ttlSeconds: number): Promise<number>;
  /** Current value; 0 when absent or expired. */
  get(key: string): Promise<number>;
  delete(key: string): Promise<void>;
  /** Creates the key for `ttlSeconds` only if it is absent (a cooldown). True when this call created it. */
  setIfAbsent(key: string, ttlSeconds: number): Promise<boolean>;
  /** Seconds left, 0 when absent or expired. */
  ttl(key: string): Promise<number>;
}

export class RedisCounters implements Counters {
  constructor(private readonly redis: Redis) {}

  async increment(key: string, ttlSeconds: number) {
    const n = await this.redis.incr(key);
    if (n === 1) await this.redis.expire(key, ttlSeconds);
    return n;
  }

  async get(key: string) {
    return Number((await this.redis.get(key)) ?? 0);
  }

  async delete(key: string) {
    await this.redis.del(key);
  }

  async setIfAbsent(key: string, ttlSeconds: number) {
    return (await this.redis.set(key, "1", "EX", ttlSeconds, "NX")) === "OK";
  }

  async ttl(key: string) {
    return Math.max(0, await this.redis.ttl(key));
  }
}

const NOW = Prisma.sql`timezone('utc', now())`;
const PURGE_EVERY_MS = 10 * 60 * 1000;

// One atomic statement per call (INSERT ... ON CONFLICT DO UPDATE), so concurrent wrong codes
// cannot undercount. A row past its expiry counts as absent and is restarted by the next increment.
export class PostgresCounters implements Counters {
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly prisma: PrismaService) {
    this.timer = setInterval(() => void this.purge(), PURGE_EVERY_MS);
    this.timer.unref?.();
  }

  async increment(key: string, ttlSeconds: number) {
    const rows = await this.prisma.$queryRaw<{ value: number }[]>`
      INSERT INTO rate_counters (key, value, expires_at)
      VALUES (${key}, 1, ${NOW} + (${ttlSeconds}::float8 * interval '1 second'))
      ON CONFLICT (key) DO UPDATE SET
        value = CASE WHEN rate_counters.expires_at <= ${NOW} THEN 1 ELSE rate_counters.value + 1 END,
        expires_at = CASE WHEN rate_counters.expires_at <= ${NOW} THEN EXCLUDED.expires_at ELSE rate_counters.expires_at END
      RETURNING value`;
    return rows[0]!.value;
  }

  async get(key: string) {
    const rows = await this.prisma.$queryRaw<{ value: number }[]>`SELECT value FROM rate_counters WHERE key = ${key} AND expires_at > ${NOW}`;
    return rows[0]?.value ?? 0;
  }

  async delete(key: string) {
    await this.prisma.$executeRaw`DELETE FROM rate_counters WHERE key = ${key}`;
  }

  async setIfAbsent(key: string, ttlSeconds: number) {
    const rows = await this.prisma.$queryRaw<{ key: string }[]>`
      INSERT INTO rate_counters (key, value, expires_at)
      VALUES (${key}, 1, ${NOW} + (${ttlSeconds}::float8 * interval '1 second'))
      ON CONFLICT (key) DO UPDATE SET value = 1, expires_at = EXCLUDED.expires_at
        WHERE rate_counters.expires_at <= ${NOW}
      RETURNING key`;
    return rows.length === 1;
  }

  async ttl(key: string) {
    const rows = await this.prisma.$queryRaw<{ s: number }[]>`
      SELECT ceil(extract(epoch FROM (expires_at - ${NOW})))::float8 AS s FROM rate_counters WHERE key = ${key} AND expires_at > ${NOW}`;
    return rows[0] ? Math.max(0, Number(rows[0].s)) : 0;
  }

  private async purge() {
    try {
      await this.prisma.$executeRaw`DELETE FROM rate_counters WHERE expires_at <= ${NOW}`;
    } catch (err) {
      new Logger("PostgresCounters").warn(`Expired counters not purged: ${(err as Error).message}`);
    }
  }

  close() {
    if (this.timer) clearInterval(this.timer);
  }
}
