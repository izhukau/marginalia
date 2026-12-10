// Wires configuration, database and tutor into the app. Shared by the hosted and the local entry.
import Anthropic from "@anthropic-ai/sdk";
import type { Hono } from "hono";
import { createApp } from "./app";
import type { AppEnv } from "./app-types";
import type { Config } from "./config";
import type { Db } from "./db";
import { migrate } from "./migrate";
import { createAnthropicTutor, createUnconfiguredTutor } from "./tutor";

export function bootstrap(config: Config, db: Db): Hono<AppEnv> {
  const tutor = config.anthropicApiKey
    ? createAnthropicTutor(new Anthropic({ apiKey: config.anthropicApiKey }), config.anthropicModel)
    : createUnconfiguredTutor();
  const ready = migrate(db);
  // Failures surface on the requests that await `ready`; this only stops an unhandled rejection.
  ready.catch((error: unknown) => console.error("migration failed:", error instanceof Error ? error.message : error));
  return createApp({ db, tutor, config, ready });
}
