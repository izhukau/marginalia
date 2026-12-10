// Embedded PostgreSQL (PGlite) for local development and tests. Never imported by the hosted entry.
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import type { Db } from "./db";

export function createPgliteDb(dataDir?: string): Db {
  const lite = new PGlite(dataDir);
  return {
    async query<T>(sql: string, params?: unknown[]) {
      const result = await lite.query<T>(sql, params);
      return { rows: result.rows };
    },
    transaction: (fn) =>
      lite.transaction((tx) =>
        fn({
          async query<T>(sql: string, params?: unknown[]) {
            const result = await tx.query<T>(sql, params);
            return { rows: result.rows };
          },
        }),
      ),
    close: () => lite.close(),
  };
}

export function createLocalDb(): Db {
  const dir = fileURLToPath(new URL("../.data/pglite", import.meta.url));
  mkdirSync(dir, { recursive: true });
  return createPgliteDb(dir);
}
