// Minimal database interface with pg (production) and PGlite (dev/tests) implementations.
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

export interface QueryResult<T> {
  rows: T[];
}

export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<QueryResult<T>>;
}

export interface Db extends Queryable {
  /** Runs `fn` atomically: commits when it resolves, rolls back when it throws. */
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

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

export function createPgDb(connectionString: string): Db {
  const pool = new pg.Pool({ connectionString });
  return {
    async query<T>(sql: string, params?: unknown[]) {
      const result = await pool.query(sql, params);
      return { rows: result.rows as T[] };
    },
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn({
          async query<T>(sql: string, params?: unknown[]) {
            const r = await client.query(sql, params);
            return { rows: r.rows as T[] };
          },
        });
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}
