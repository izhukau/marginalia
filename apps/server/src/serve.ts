// Long-running server for local development and Docker.
import { serve } from "@hono/node-server";
import { bootstrap } from "./bootstrap";
import { loadConfig } from "./config";
import { createPgDb, type Db } from "./db";

async function openDb(databaseUrl: string | null): Promise<Db> {
  if (databaseUrl) return createPgDb(databaseUrl);
  const { createLocalDb } = await import("./db-local");
  return createLocalDb();
}

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const app = bootstrap(config, await openDb(config.databaseUrl));
  serve({ fetch: app.fetch, port: config.port }, (info) => {
    console.log(`marginalia server listening on :${info.port} (${config.databaseUrl ? "postgres" : "pglite"})`);
  });
}

main().catch((error: unknown) => {
  console.error("failed to start:", error instanceof Error ? error.message : error);
  process.exit(1);
});
