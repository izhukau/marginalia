import Anthropic from "@anthropic-ai/sdk";
import { serve } from "@hono/node-server";
import { createApp } from "./app";
import { loadConfig } from "./config";
import { createLocalDb, createPgDb } from "./db";
import { migrate } from "./migrate";
import { createAnthropicTutor, createUnconfiguredTutor } from "./tutor";

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const db = config.databaseUrl ? createPgDb(config.databaseUrl) : createLocalDb();
  await migrate(db);
  const tutor = config.anthropicApiKey
    ? createAnthropicTutor(new Anthropic({ apiKey: config.anthropicApiKey }), config.anthropicModel)
    : createUnconfiguredTutor();
  const app = createApp({ db, tutor, config });
  serve({ fetch: app.fetch, port: config.port }, (info) => {
    console.log(`marginalia server listening on :${info.port} (${config.databaseUrl ? "postgres" : "pglite"})`);
  });
}

main().catch((error: unknown) => {
  console.error("failed to start:", error instanceof Error ? error.message : error);
  process.exit(1);
});
