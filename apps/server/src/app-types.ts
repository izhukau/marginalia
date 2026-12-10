import type { User } from "@marginalia/core";
import type { Config } from "./config";
import type { Db } from "./db";
import type { RateLimiter } from "./rate-limit";
import type { Tutor } from "./tutor";

export interface AppDeps {
  db: Db;
  tutor: Tutor;
  config: Config;
  now?: () => number;
  /** Requests wait for this (e.g. migrations) before touching the database. */
  ready?: Promise<void>;
}

export interface Limiters {
  auth: RateLimiter;
  ai: RateLimiter;
}

export interface RouteDeps {
  db: Db;
  tutor: Tutor;
  config: Config;
  now: () => number;
  limiters: Limiters;
}

export type AppEnv = { Variables: { user: User } };
