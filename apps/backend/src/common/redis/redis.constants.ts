// A ioredis client, or null when Redis mode is off (the process then never connects to Redis).
export const REDIS_CLIENT = Symbol("REDIS_CLIENT");
