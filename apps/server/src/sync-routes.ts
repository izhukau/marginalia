import { SyncRequestSchema } from "@marginalia/core";
import { Hono } from "hono";
import type { AppEnv, RouteDeps } from "./app-types";
import { syncCards } from "./sync-store";
import { parseBody } from "./validate";

export function syncRoutes({ db }: RouteDeps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.post("/", async (c) => {
    const body = await parseBody(c, SyncRequestSchema);
    return c.json(await syncCards(db, c.get("user").id, body));
  });

  return app;
}
