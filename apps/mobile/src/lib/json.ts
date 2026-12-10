import type { z } from 'zod';

import { storage } from './storage';

/** Reads and validates stored JSON. Corrupt or outdated data yields the fallback instead of a crash. */
export function readJson<S extends z.ZodType>(key: string, schema: S, fallback: z.output<S>): z.output<S> {
  const raw = storage.get(key);
  if (raw === null) return fallback;
  try {
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown): void {
  storage.set(key, JSON.stringify(value));
}
