import { CredentialsSchema, type Session } from "@marginalia/core";
import { Hono } from "hono";
import type { AppEnv, RouteDeps } from "./app-types";
import { bearerToken, requireAuth } from "./auth-middleware";
import { clientIp } from "./client-ip";
import { hashPassword, safeEqual, verifyPassword } from "./crypto";
import { HttpError } from "./http-error";
import { createSession, createUser, deleteSession, findUserByEmail } from "./users";
import { parseBody } from "./validate";

const BAD_LOGIN = "Wrong email or password";

export function authRoutes({ db, config, now, limiters }: RouteDeps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  const byIp = limiters.auth.middleware((c) => clientIp(c, config.trustProxy));

  app.post("/register", byIp, async (c) => {
    const body = await parseBody(c, CredentialsSchema);
    if (config.inviteCode && !(body.inviteCode && safeEqual(body.inviteCode, config.inviteCode))) {
      throw new HttpError(403, "A valid invite code is required");
    }
    const user = await createUser(db, body.email, await hashPassword(body.password), now());
    if (!user) throw new HttpError(409, "This email is already registered");
    const session: Session = { token: await createSession(db, user.id, now()), user };
    return c.json(session);
  });

  app.post("/login", byIp, async (c) => {
    const body = await parseBody(c, CredentialsSchema);
    const found = await findUserByEmail(db, body.email);
    const valid = await verifyPassword(body.password, found?.passwordHash ?? null);
    if (!found || !valid) throw new HttpError(401, BAD_LOGIN);
    const { passwordHash: _omit, ...user } = found;
    const session: Session = { token: await createSession(db, user.id, now()), user };
    return c.json(session);
  });

  app.post("/logout", requireAuth(db, now), async (c) => {
    const token = bearerToken(c.req.header("authorization"));
    if (token) await deleteSession(db, token);
    return c.json({ ok: true });
  });

  return app;
}
