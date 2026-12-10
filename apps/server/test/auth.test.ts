import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SESSION_TTL_MS } from "../src/users";
import { authed, json, makeCtx, register, type TestCtx } from "./helpers";

let ctx: TestCtx;
beforeAll(async () => {
  ctx = await makeCtx();
});
afterAll(() => ctx.db.close());

describe("health", () => {
  it("answers without auth", async () => {
    const res = await ctx.app.request("/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("returns json 404 for unknown routes", async () => {
    const res = await ctx.app.request("/api/nope");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Not found" });
  });
});

describe("register and login", () => {
  it("registers, lowercases email, defaults level to B1, stores only a hash", async () => {
    const session = await register(ctx, "Mixed@Example.com");
    expect(session.user.email).toBe("mixed@example.com");
    expect(session.user.level).toBe("B1");
    const stored = await ctx.db.query<{ token_hash: string; password_hash: string }>(
      "SELECT s.token_hash, u.password_hash FROM sessions s JOIN users u ON u.id = s.user_id WHERE u.email = $1",
      ["mixed@example.com"],
    );
    expect(stored.rows[0]?.token_hash).not.toBe(session.token);
    expect(stored.rows[0]?.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(stored.rows[0]?.password_hash).toMatch(/^[0-9a-f]+:[0-9a-f]+$/);
    expect(stored.rows[0]?.password_hash).not.toContain("password123");
  });

  it("rejects a duplicate email with 409", async () => {
    await register(ctx, "dup@example.com");
    const res = await ctx.app.request("/api/auth/register", json({ email: "DUP@example.com", password: "password123" }));
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: string }).error).toMatch(/already/);
  });

  it("logs in with the right password and rejects wrong ones identically", async () => {
    await register(ctx, "login@example.com", "correct-horse");
    const ok = await ctx.app.request("/api/auth/login", json({ email: "login@example.com", password: "correct-horse" }));
    expect(ok.status).toBe(200);
    const wrongPass = await ctx.app.request("/api/auth/login", json({ email: "login@example.com", password: "wrong-pass-1" }));
    const wrongUser = await ctx.app.request("/api/auth/login", json({ email: "ghost@example.com", password: "wrong-pass-1" }));
    expect(wrongPass.status).toBe(401);
    expect(wrongUser.status).toBe(401);
    expect(await wrongPass.json()).toEqual(await wrongUser.json());
  });

  it("returns 400 for malformed bodies", async () => {
    const bad = await ctx.app.request("/api/auth/register", json({ email: "nope", password: "short" }));
    expect(bad.status).toBe(400);
    const notJson = await ctx.app.request("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{oops",
    });
    expect(notJson.status).toBe(400);
  });
});

describe("sessions", () => {
  it("rejects missing, malformed and unknown tokens", async () => {
    expect((await ctx.app.request("/api/me")).status).toBe(401);
    expect((await ctx.app.request("/api/me", { headers: { authorization: "Basic abc" } })).status).toBe(401);
    expect((await ctx.app.request("/api/me", authed("not-a-real-token"))).status).toBe(401);
  });

  it("expires after 90 days", async () => {
    const session = await register(ctx, "exp@example.com");
    expect((await ctx.app.request("/api/me", authed(session.token))).status).toBe(200);
    ctx.clock.now += SESSION_TTL_MS + 1;
    expect((await ctx.app.request("/api/me", authed(session.token))).status).toBe(401);
    ctx.clock.now -= SESSION_TTL_MS + 1;
  });

  it("logout deletes only that session", async () => {
    await register(ctx, "out@example.com", "password123");
    const login = await ctx.app.request("/api/auth/login", json({ email: "out@example.com", password: "password123" }));
    const second = (await login.json()) as { token: string };
    const first = (await (await ctx.app.request("/api/auth/login", json({ email: "out@example.com", password: "password123" }))).json()) as { token: string };
    const res = await ctx.app.request("/api/auth/logout", authed(second.token, "POST"));
    expect(res.status).toBe(200);
    expect((await ctx.app.request("/api/me", authed(second.token))).status).toBe(401);
    expect((await ctx.app.request("/api/me", authed(first.token))).status).toBe(200);
  });

  it("logout requires auth", async () => {
    expect((await ctx.app.request("/api/auth/logout", { method: "POST" })).status).toBe(401);
  });
});

describe("invite code", () => {
  it("requires the matching code when INVITE_CODE is set", async () => {
    const gated = await makeCtx({ INVITE_CODE: "let-me-in" });
    const body = { email: "i@example.com", password: "password123" };
    expect((await gated.app.request("/api/auth/register", json(body))).status).toBe(403);
    expect((await gated.app.request("/api/auth/register", json({ ...body, inviteCode: "nope" }))).status).toBe(403);
    expect((await gated.app.request("/api/auth/register", json({ ...body, inviteCode: "let-me-in" }))).status).toBe(200);
    await gated.db.close();
  });
});

describe("rate limiting", () => {
  it("returns 429 after 10 auth requests per minute and resets in the next window", async () => {
    const limited = await makeCtx({}, {});
    const attempt = () => limited.app.request("/api/auth/login", json({ email: "x@example.com", password: "password123" }));
    for (let i = 0; i < 10; i += 1) expect((await attempt()).status).toBe(401);
    expect((await attempt()).status).toBe(429);
    limited.clock.now += 61_000;
    expect((await attempt()).status).toBe(401);
    await limited.db.close();
  });

  it("keys by x-forwarded-for only when TRUST_PROXY=1", async () => {
    const trusted = await makeCtx({ TRUST_PROXY: "1" }, {});
    const from = (ip: string) =>
      trusted.app.request("/api/auth/login", {
        ...json({ email: "x@example.com", password: "password123" }),
        headers: { "content-type": "application/json", "x-forwarded-for": ip },
      });
    for (let i = 0; i < 10; i += 1) await from("1.1.1.1");
    expect((await from("1.1.1.1")).status).toBe(429);
    expect((await from("2.2.2.2")).status).toBe(401);
    await trusted.db.close();

    const untrusted = await makeCtx({}, {});
    const spoof = (ip: string) =>
      untrusted.app.request("/api/auth/login", {
        ...json({ email: "x@example.com", password: "password123" }),
        headers: { "content-type": "application/json", "x-forwarded-for": ip },
      });
    for (let i = 0; i < 10; i += 1) await spoof(`9.9.9.${i}`);
    expect((await spoof("9.9.9.99")).status).toBe(429);
    await untrusted.db.close();
  });
});

describe("hardening", () => {
  it("rejects oversized bodies with 413", async () => {
    const res = await ctx.app.request("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", "content-length": String(300 * 1024) },
      body: JSON.stringify({ email: "a@example.com", password: "x".repeat(300 * 1024) }),
    });
    expect(res.status).toBe(413);
  });

  it("applies CORS only for configured origins (dev origin allowed outside production)", async () => {
    const allowed = await ctx.app.request("/api/health", { headers: { origin: "http://localhost:8081" } });
    expect(allowed.headers.get("access-control-allow-origin")).toBe("http://localhost:8081");
    const denied = await ctx.app.request("/api/health", { headers: { origin: "https://evil.example" } });
    expect(denied.headers.get("access-control-allow-origin")).toBeNull();
    const prod = await makeCtx({ NODE_ENV: "production", DATABASE_URL: "x", ANTHROPIC_API_KEY: "k", CORS_ORIGINS: "https://app.example" });
    const okProd = await prod.app.request("/api/health", { headers: { origin: "https://app.example" } });
    expect(okProd.headers.get("access-control-allow-origin")).toBe("https://app.example");
    const devInProd = await prod.app.request("/api/health", { headers: { origin: "http://localhost:8081" } });
    expect(devInProd.headers.get("access-control-allow-origin")).toBeNull();
    await prod.db.close();
  });

  it("hides internals behind a 500", async () => {
    const broken = await makeCtx();
    const session = await register(broken);
    await broken.db.query("DROP TABLE known_words");
    broken.tutor.nextAnalysis = { sentence: "Hello there.", translation: "Привет.", words: [] };
    const res = await broken.app.request("/api/known", json({ lemma: "a", known: true }, session.token));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Internal error" });
    await broken.db.close();
  });
});
