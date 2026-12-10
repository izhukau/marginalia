// Hosted entry. `pnpm build` bundles this into index.mjs, whose default export Vercel runs as a function.
// For a local server use serve.ts.
import { bootstrap } from "./bootstrap";
import { loadConfig } from "./config";
import { createPgDb } from "./db";

const config = loadConfig(process.env);
if (!config.databaseUrl) throw new Error("DATABASE_URL is required");

export default bootstrap(config, createPgDb(config.databaseUrl));
