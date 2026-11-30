// Redis client. Redis holds only short-lived, derived data (recent chat messages, rate limits).
// If Redis is down, Yard keeps working: callers treat every Redis error as "no data".
import { Redis } from "ioredis";

const globalForRedis = globalThis as unknown as { yardRedis?: Redis };

function createRedis(): Redis {
  const r = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379", {
    maxRetriesPerRequest: 1, // fail fast instead of hanging a request
    connectTimeout: 2_000,
    enableOfflineQueue: false,
  });
  r.on("error", (err) => console.error("Redis error:", err.message));
  return r;
}

export const redis: Redis = globalForRedis.yardRedis ?? createRedis();
if (process.env.NODE_ENV !== "production") globalForRedis.yardRedis = redis;
