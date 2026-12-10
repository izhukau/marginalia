import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "./app-types";
import type { Db } from "./db";
import { HttpError } from "./http-error";
import { findUserBySession } from "./users";

const BEARER = /^Bearer\s+(\S+)$/i;

export function bearerToken(header: string | undefined): string | null {
  const match = header ? BEARER.exec(header) : null;
  return match?.[1] ?? null;
}

export function requireAuth(db: Db, now: () => number): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const token = bearerToken(c.req.header("authorization"));
    const user = token ? await findUserBySession(db, token, now()) : null;
    if (!user) throw new HttpError(401, "Not signed in");
    c.set("user", user);
    await next();
  };
}
