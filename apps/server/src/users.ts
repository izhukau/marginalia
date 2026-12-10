// User, session and known-word persistence.
import { randomUUID } from "node:crypto";
import type { Level, User } from "@marginalia/core";
import { LEVELS } from "@marginalia/core";
import { newSessionToken, sha256Hex } from "./crypto";
import type { Db } from "./db";

export const SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000;
export const DEFAULT_LEVEL: Level = "B1";

interface UserRow {
  id: string;
  email: string;
  level: string;
}

export interface UserWithHash extends User {
  passwordHash: string;
}

function toUser(row: UserRow): User {
  const level = LEVELS.find((l) => l === row.level) ?? DEFAULT_LEVEL;
  return { id: row.id, email: row.email, level };
}

/** Returns null when the email is already registered. */
export async function createUser(db: Db, email: string, passwordHash: string, at: number): Promise<User | null> {
  const id = randomUUID();
  const { rows } = await db.query<UserRow>(
    `INSERT INTO users (id, email, password_hash, level, created_at) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (email) DO NOTHING RETURNING id, email, level`,
    [id, email, passwordHash, DEFAULT_LEVEL, at],
  );
  const row = rows[0];
  return row ? toUser(row) : null;
}

export async function findUserByEmail(db: Db, email: string): Promise<UserWithHash | null> {
  const { rows } = await db.query<UserRow & { password_hash: string }>(
    "SELECT id, email, level, password_hash FROM users WHERE email = $1",
    [email],
  );
  const row = rows[0];
  return row ? { ...toUser(row), passwordHash: row.password_hash } : null;
}

export async function setLevel(db: Db, userId: string, level: Level): Promise<User | null> {
  const { rows } = await db.query<UserRow>(
    "UPDATE users SET level = $2 WHERE id = $1 RETURNING id, email, level",
    [userId, level],
  );
  const row = rows[0];
  return row ? toUser(row) : null;
}

/** Stores only the token hash; the raw token is returned to the caller once. */
export async function createSession(db: Db, userId: string, at: number): Promise<string> {
  const token = newSessionToken();
  await db.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)", [
    sha256Hex(token),
    userId,
    at + SESSION_TTL_MS,
  ]);
  return token;
}

export async function findUserBySession(db: Db, token: string, at: number): Promise<User | null> {
  const { rows } = await db.query<UserRow>(
    `SELECT u.id, u.email, u.level FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > $2`,
    [sha256Hex(token), at],
  );
  const row = rows[0];
  return row ? toUser(row) : null;
}

export async function deleteSession(db: Db, token: string): Promise<void> {
  await db.query("DELETE FROM sessions WHERE token_hash = $1", [sha256Hex(token)]);
}

export async function knownLemmas(db: Db, userId: string): Promise<Set<string>> {
  const { rows } = await db.query<{ lemma: string }>("SELECT lemma FROM known_words WHERE user_id = $1", [userId]);
  return new Set(rows.map((r) => r.lemma));
}

export async function setKnown(db: Db, userId: string, lemma: string, known: boolean): Promise<void> {
  if (known) {
    await db.query("INSERT INTO known_words (user_id, lemma) VALUES ($1, $2) ON CONFLICT DO NOTHING", [userId, lemma]);
  } else {
    await db.query("DELETE FROM known_words WHERE user_id = $1 AND lemma = $2", [userId, lemma]);
  }
}
