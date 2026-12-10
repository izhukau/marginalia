// Environment parsing. Fails fast in production when required secrets are missing.
export interface Config {
  port: number;
  production: boolean;
  databaseUrl: string | null;
  anthropicApiKey: string | null;
  anthropicModel: string;
  inviteCode: string | null;
  corsOrigins: readonly string[];
  trustProxy: boolean;
  authLimitPerMinute: number;
  aiLimitPerMinute: number;
}

export const DEFAULT_PORT = 8787;
export const DEFAULT_MODEL = "claude-haiku-4-5";
export const DEV_CORS_ORIGIN = "http://localhost:8081";
const AUTH_LIMIT_PER_MINUTE = 10;
const AI_LIMIT_PER_MINUTE = 60;

type Env = Record<string, string | undefined>;

function nonEmpty(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function parsePort(value: string | undefined): number {
  if (!nonEmpty(value)) return DEFAULT_PORT;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT: ${value}`);
  }
  return port;
}

export function loadConfig(env: Env): Config {
  const production = env.NODE_ENV === "production";
  const databaseUrl = nonEmpty(env.DATABASE_URL);
  const anthropicApiKey = nonEmpty(env.ANTHROPIC_API_KEY);
  if (production && !anthropicApiKey) throw new Error("ANTHROPIC_API_KEY is required in production");
  if (production && !databaseUrl) throw new Error("DATABASE_URL is required in production");
  const configured = (nonEmpty(env.CORS_ORIGINS) ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return {
    port: parsePort(env.PORT),
    production,
    databaseUrl,
    anthropicApiKey,
    anthropicModel: nonEmpty(env.ANTHROPIC_MODEL) ?? DEFAULT_MODEL,
    inviteCode: nonEmpty(env.INVITE_CODE),
    corsOrigins: production ? configured : [...configured, DEV_CORS_ORIGIN],
    trustProxy: env.TRUST_PROXY === "1",
    authLimitPerMinute: AUTH_LIMIT_PER_MINUTE,
    aiLimitPerMinute: AI_LIMIT_PER_MINUTE,
  };
}
