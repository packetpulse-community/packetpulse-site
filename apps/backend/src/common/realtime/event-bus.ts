import { EventEmitter } from "node:events";
import type Redis from "ioredis";

export const EVENT_BUS = Symbol("EVENT_BUS");
export const PRESENCE_STORE = Symbol("PRESENCE_STORE");

// Realtime fan-out between whoever emits an event (a job processor) and the socket gateway. Redis
// mode: Redis pub/sub, correct across several backend replicas. Redis off: in-process, so one
// backend instance is assumed (a second instance would not see the first one's events).
export interface EventBus {
  publish(channel: string, message: string): Promise<void>;
  subscribe(channel: string, handler: (message: string) => void): Promise<void>;
  close(): Promise<void>;
}

export class RedisEventBus implements EventBus {
  private subscriber: Redis | null = null;
  private readonly handlers = new Map<string, Array<(message: string) => void>>();

  constructor(private readonly redis: Redis) {}

  async publish(channel: string, message: string) {
    await this.redis.publish(channel, message);
  }

  async subscribe(channel: string, handler: (message: string) => void) {
    if (!this.subscriber) {
      this.subscriber = this.redis.duplicate(); // a client in subscribe mode cannot run other commands
      this.subscriber.on("message", (ch: string, message: string) => this.handlers.get(ch)?.forEach((h) => h(message)));
    }
    this.handlers.set(channel, [...(this.handlers.get(channel) ?? []), handler]);
    await this.subscriber.subscribe(channel);
  }

  async close() {
    try {
      await this.subscriber?.quit();
    } catch {
      // closing a connection that is already gone is fine
    }
  }
}

export class InProcessEventBus implements EventBus {
  private readonly emitter = new EventEmitter();

  async publish(channel: string, message: string) {
    this.emitter.emit(channel, message);
  }

  async subscribe(channel: string, handler: (message: string) => void) {
    this.emitter.on(channel, handler);
  }

  async close() {
    this.emitter.removeAllListeners();
  }
}

// Who has a live socket (admin "online now"). Redis mode: a shared set. Redis off: this process's set.
export interface PresenceStore {
  add(userId: string): Promise<void>;
  remove(userId: string): Promise<void>;
  members(): Promise<string[]>;
  count(): Promise<number>;
}

const PRESENCE_KEY = "realtime:presence";

export class RedisPresenceStore implements PresenceStore {
  constructor(private readonly redis: Redis) {}
  async add(userId: string) {
    await this.redis.sadd(PRESENCE_KEY, userId);
  }
  async remove(userId: string) {
    await this.redis.srem(PRESENCE_KEY, userId);
  }
  members() {
    return this.redis.smembers(PRESENCE_KEY);
  }
  count() {
    return this.redis.scard(PRESENCE_KEY);
  }
}

export class MemoryPresenceStore implements PresenceStore {
  private readonly set = new Set<string>();
  async add(userId: string) {
    this.set.add(userId);
  }
  async remove(userId: string) {
    this.set.delete(userId);
  }
  async members() {
    return [...this.set];
  }
  async count() {
    return this.set.size;
  }
}
