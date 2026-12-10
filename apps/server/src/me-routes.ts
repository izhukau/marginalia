import { ProfileUpdateSchema } from "@marginalia/core";
import { Hono } from "hono";
import type { AppEnv, RouteDeps } from "./app-types";
import { HttpError } from "./http-error";
import { setLevel } from "./users";
import { parseBody } from "./validate";

export function meRoutes({ db }: RouteDeps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.get("/", (c) => c.json(c.get("user")));

  app.put("/", async (c) => {
    const body = await parseBody(c, ProfileUpdateSchema);
    const user = await setLevel(db, c.get("user").id, body.level);
    if (!user) throw new HttpError(404, "User not found");
    return c.json(user);
  });

  return app;
}
