import { randomUUID } from "node:crypto";
import { vi } from "vitest";
import type { Card, Session } from "@marginalia/core";
import { createApp } from "../src/app";
import { loadConfig, type Config } from "../src/config";
import type { Db } from "../src/db";
import { createPgliteDb } from "../src/db-local";
import { migrate } from "../src/migrate";
import type { Tutor, TutorAnalysis, TutorGloss } from "../src/tutor";

// PGlite start-up is slow when many test files boot in parallel.
vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

export interface FakeTutor extends Tutor {
  analyzeCalls: { text: string; level: string }[];
  glossCalls: { sentence: string; phrase: string }[];
  nextAnalysis: TutorAnalysis | Error;
  nextGloss: TutorGloss | Error;
}

export function fakeTutor(): FakeTutor {
  const tutor: FakeTutor = {
    analyzeCalls: [],
    glossCalls: [],
    nextAnalysis: { sentence: "", translation: "", words: [] },
    nextGloss: { lemma: "x", partOfSpeech: "noun", translation: "икс" },
    async analyze(text, level) {
      tutor.analyzeCalls.push({ text, level });
      if (tutor.nextAnalysis instanceof Error) throw tutor.nextAnalysis;
      return tutor.nextAnalysis;
    },
    async gloss(sentence, phrase) {
      tutor.glossCalls.push({ sentence, phrase });
      if (tutor.nextGloss instanceof Error) throw tutor.nextGloss;
      return tutor.nextGloss;
    },
  };
  return tutor;
}

export interface TestCtx {
  db: Db;
  tutor: FakeTutor;
  app: ReturnType<typeof createApp>;
  clock: { now: number };
  config: Config;
}

/** Auth limit is raised by default so tests can register many users from one "IP". */
export async function makeCtx(
  env: Record<string, string> = {},
  overrides: Partial<Config> = { authLimitPerMinute: 10_000 },
): Promise<TestCtx> {
  const db = createPgliteDb();
  await migrate(db);
  const tutor = fakeTutor();
  const clock = { now: 1_700_000_000_000 };
  const config = { ...loadConfig(env), ...overrides };
  const app = createApp({ db, tutor, config, now: () => clock.now });
  return { db, tutor, app, clock, config };
}

export function json(body: unknown, token?: string, method = "POST"): RequestInit {
  return {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  };
}

export function authed(token: string, method = "GET"): RequestInit {
  return { method, headers: { authorization: `Bearer ${token}` } };
}

export async function register(
  ctx: TestCtx,
  email = "a@example.com",
  password = "password123",
  extra: Record<string, unknown> = {},
): Promise<Session> {
  const res = await ctx.app.request("/api/auth/register", json({ email, password, ...extra }));
  if (res.status !== 200) throw new Error(`register failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as Session;
}

export function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    id: randomUUID(),
    sentence: "The quick brown fox jumps.",
    translation: "Быстрая лиса прыгает.",
    highlights: [],
    source: "",
    createdAt: 1000,
    updatedAt: 1000,
    deleted: false,
    srs: { due: 0, interval: 0, repetitions: 0, easeFactor: 2.5, lapses: 0, lastReviewedAt: null },
    ...overrides,
  };
}
