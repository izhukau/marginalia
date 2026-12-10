import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { authed, json, makeCtx, register, type TestCtx } from "./helpers";

let ctx: TestCtx;
beforeAll(async () => {
  ctx = await makeCtx();
});
afterAll(() => ctx.db.close());

describe("profile", () => {
  it("returns the current user", async () => {
    const session = await register(ctx);
    const res = await ctx.app.request("/api/me", authed(session.token));
    expect(await res.json()).toEqual(session.user);
  });

  it("updates the level and persists it", async () => {
    const session = await register(ctx, "p@example.com");
    const put = await ctx.app.request("/api/me", json({ level: "C1" }, session.token, "PUT"));
    expect(put.status).toBe(200);
    expect(((await put.json()) as { level: string }).level).toBe("C1");
    const get = await ctx.app.request("/api/me", authed(session.token));
    expect(((await get.json()) as { level: string }).level).toBe("C1");
  });

  it("rejects an unknown level", async () => {
    const session = await register(ctx, "q@example.com");
    const res = await ctx.app.request("/api/me", json({ level: "Z9" }, session.token, "PUT"));
    expect(res.status).toBe(400);
  });

  it("requires auth", async () => {
    const res = await ctx.app.request("/api/me", json({ level: "B2" }, undefined, "PUT"));
    expect(res.status).toBe(401);
  });
});
