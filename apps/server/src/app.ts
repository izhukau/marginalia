import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import type { AppDeps, AppEnv, RouteDeps } from "./app-types";
import { aiRoutes } from "./ai-routes";
import { requireAuth } from "./auth-middleware";
import { authRoutes } from "./auth-routes";
import { HttpError } from "./http-error";
import { meRoutes } from "./me-routes";
import { createRateLimiter } from "./rate-limit";
import { syncRoutes } from "./sync-routes";

export const MAX_BODY_BYTES = 256 * 1024;

export function createApp(deps: AppDeps): Hono<AppEnv> {
  const now = deps.now ?? Date.now;
  const { config } = deps;
  const route: RouteDeps = {
    db: deps.db,
    tutor: deps.tutor,
    config,
    now,
    limiters: {
      auth: createRateLimiter(config.authLimitPerMinute, now),
      ai: createRateLimiter(config.aiLimitPerMinute, now),
    },
  };
  const auth = requireAuth(deps.db, now);

  const app = new Hono<AppEnv>();
  if (deps.ready) {
    const ready = deps.ready;
    app.use(async (_c, next) => {
      await ready;
      await next();
    });
  }
  app.use(secureHeaders());
  app.use(
    "/api/*",
    cors({
      origin: (origin) => (config.corsOrigins.includes(origin) ? origin : null),
      allowHeaders: ["Authorization", "Content-Type"],
      allowMethods: ["GET", "POST", "PUT", "OPTIONS"],
    }),
  );
  app.use(
    "/api/*",
    bodyLimit({
      maxSize: MAX_BODY_BYTES,
      onError: (c) => c.json({ error: "Request body too large" }, 413),
    }),
  );

  app.get("/api/health", (c) => c.json({ ok: true }));
  app.route("/api/auth", authRoutes(route));
  app.use("/api/me/*", auth);
  app.use("/api/me", auth);
  app.use("/api/analyze", auth);
  app.use("/api/gloss", auth);
  app.use("/api/known", auth);
  app.use("/api/sync", auth);
  app.route("/api/me", meRoutes(route));
  app.route("/api", aiRoutes(route));
  app.route("/api/sync", syncRoutes(route));

  app.notFound((c) => c.json({ error: "Not found" }, 404));
  app.onError((error, c) => {
    if (error instanceof HttpError) return c.json({ error: error.message }, error.status);
    console.error("unhandled error:", error.name, error.message);
    return c.json({ error: "Internal error" }, 500);
  });
  return app;
}
