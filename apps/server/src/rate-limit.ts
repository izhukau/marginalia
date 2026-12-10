import type { Context, MiddlewareHandler } from "hono";
import { HttpError } from "./http-error";

export const WINDOW_MS = 60_000;
const PRUNE_THRESHOLD = 10_000;

interface Bucket {
  windowStart: number;
  count: number;
}

export interface RateLimiter {
  middleware(keyOf: (c: Context) => string): MiddlewareHandler;
  reset(): void;
}

/** In-memory fixed-window limiter. One instance per limit class. */
export function createRateLimiter(max: number, now: () => number): RateLimiter {
  const buckets = new Map<string, Bucket>();

  const prune = (at: number) => {
    for (const [key, bucket] of buckets) {
      if (at - bucket.windowStart >= WINDOW_MS) buckets.delete(key);
    }
  };

  return {
    middleware: (keyOf) => async (c, next) => {
      const at = now();
      if (buckets.size > PRUNE_THRESHOLD) prune(at);
      const key = keyOf(c);
      const current = buckets.get(key);
      const fresh = !current || at - current.windowStart >= WINDOW_MS;
      const bucket: Bucket = fresh ? { windowStart: at, count: 1 } : { ...current, count: current.count + 1 };
      buckets.set(key, bucket);
      if (bucket.count > max) throw new HttpError(429, "Too many requests, slow down");
      await next();
    },
    reset: () => buckets.clear(),
  };
}
