import type { Card, SyncResponse } from "@marginalia/core";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { json, makeCard, makeCtx, register, type TestCtx } from "./helpers";

let ctx: TestCtx;
let token: string;
let counter = 0;
beforeAll(async () => {
  ctx = await makeCtx();
  token = (await register(ctx)).token;
});
afterAll(() => ctx.db.close());

async function sync(
  tok: string,
  body: { cursor?: number; cards?: Card[]; reviews?: unknown[] } = {},
): Promise<SyncResponse> {
  const res = await ctx.app.request("/api/sync", json({ cursor: 0, cards: [], reviews: [], ...body }, tok));
  expect(res.status).toBe(200);
  return (await res.json()) as SyncResponse;
}

async function newUser(): Promise<string> {
  counter += 1;
  return (await register(ctx, `sync${counter}@example.com`)).token;
}

describe("sync last-write-wins", () => {
  it("stores new cards and returns them with a cursor", async () => {
    const t = await newUser();
    const card = makeCard();
    const res = await sync(t, { cards: [card] });
    expect(res.cards).toEqual([card]);
    expect(res.cursor).toBeGreaterThan(0);
  });

  it("accepts newer updates and rejects older or equal ones", async () => {
    const t = await newUser();
    const card = makeCard({ updatedAt: 2000, translation: "v2" });
    await sync(t, { cards: [card] });
    const older = await sync(t, { cards: [{ ...card, updatedAt: 1500, translation: "old" }] });
    expect(older.cards.find((c) => c.id === card.id)?.translation).toBe("v2");
    const equal = await sync(t, { cards: [{ ...card, translation: "same-ts" }] });
    expect(equal.cards.find((c) => c.id === card.id)?.translation).toBe("v2");
    const newer = await sync(t, { cards: [{ ...card, updatedAt: 3000, translation: "v3" }] });
    expect(newer.cards.find((c) => c.id === card.id)?.translation).toBe("v3");
  });

  it("server-side changes flow back to a second device via the cursor", async () => {
    const t = await newUser();
    const first = await sync(t, { cards: [makeCard()] });
    const idle = await sync(t, { cursor: first.cursor });
    expect(idle.cards).toEqual([]);
    expect(idle.cursor).toBe(first.cursor);
    const second = makeCard();
    await sync(t, { cards: [second] });
    const delta = await sync(t, { cursor: first.cursor });
    expect(delta.cards.map((c) => c.id)).toEqual([second.id]);
    expect(delta.cursor).toBeGreaterThan(first.cursor);
    const fresh = await sync(t, { cursor: 0 });
    expect(fresh.cards).toHaveLength(2);
  });

  it("only re-sequences accepted writes", async () => {
    const t = await newUser();
    const card = makeCard({ updatedAt: 5000 });
    const first = await sync(t, { cards: [card] });
    const rejected = await sync(t, { cursor: first.cursor, cards: [{ ...card, updatedAt: 10 }] });
    expect(rejected.cards).toEqual([]);
    expect(rejected.cursor).toBe(first.cursor);
  });

  it("returns tombstones", async () => {
    const t = await newUser();
    const card = makeCard();
    const created = await sync(t, { cards: [card] });
    const deleted = await sync(t, { cursor: created.cursor, cards: [{ ...card, deleted: true, updatedAt: 2000 }] });
    expect(deleted.cards).toHaveLength(1);
    expect(deleted.cards[0]?.deleted).toBe(true);
  });

  it("keeps the request cursor when the user has no cards", async () => {
    const t = await newUser();
    const res = await sync(t, { cursor: 42 });
    expect(res).toEqual({ cursor: 42, cards: [] });
  });

  it("applies duplicates within one batch in order", async () => {
    const t = await newUser();
    const card = makeCard({ updatedAt: 1, translation: "a" });
    const res = await sync(t, { cards: [card, { ...card, updatedAt: 2, translation: "b" }] });
    expect(res.cards).toHaveLength(1);
    expect(res.cards[0]?.translation).toBe("b");
  });
});

describe("sync isolation", () => {
  it("never shows or overwrites another user's cards", async () => {
    const alice = await newUser();
    const bob = await newUser();
    const secret = makeCard({ translation: "alice-secret", updatedAt: 1000 });
    await sync(alice, { cards: [secret] });
    const bobView = await sync(bob, { cards: [{ ...secret, translation: "hijack", updatedAt: 9999 }] });
    expect(bobView.cards).toEqual([]);
    expect(JSON.stringify(bobView)).not.toContain("alice-secret");
    const aliceView = await sync(alice);
    expect(aliceView.cards[0]?.translation).toBe("alice-secret");
    expect(aliceView.cards[0]?.updatedAt).toBe(1000);
  });

  it("ignores reviews for foreign cards", async () => {
    const alice = await newUser();
    const bob = await newUser();
    const card = makeCard();
    await sync(alice, { cards: [card] });
    const review = { id: randomUUID(), cardId: card.id, grade: "good", reviewedAt: 5 };
    await sync(bob, { reviews: [review] });
    const rows = await ctx.db.query("SELECT id FROM reviews WHERE id = $1", [review.id]);
    expect(rows.rows).toHaveLength(0);
  });
});

describe("sync reviews", () => {
  it("inserts reviews idempotently, including in the same batch as the card", async () => {
    const t = await newUser();
    const card = makeCard();
    const review = { id: randomUUID(), cardId: card.id, grade: "easy", reviewedAt: 7 };
    await sync(t, { cards: [card], reviews: [review, review] });
    await sync(t, { reviews: [review] });
    const rows = await ctx.db.query("SELECT id FROM reviews WHERE id = $1", [review.id]);
    expect(rows.rows).toHaveLength(1);
  });
});

describe("sync validation", () => {
  it("rejects invalid cards, oversize batches and anonymous calls", async () => {
    const t = await newUser();
    const bad = await ctx.app.request("/api/sync", json({ cursor: 0, cards: [{ id: "nope" }], reviews: [] }, t));
    expect(bad.status).toBe(400);
    const cards = Array.from({ length: 501 }, () => makeCard());
    const big = await ctx.app.request("/api/sync", json({ cursor: 0, cards, reviews: [] }, t));
    expect(big.status).toBe(400);
    const anon = await ctx.app.request("/api/sync", json({ cursor: 0, cards: [], reviews: [] }));
    expect(anon.status).toBe(401);
  });

  it("skips stored rows that no longer validate", async () => {
    const t = await newUser();
    const card = makeCard();
    await sync(t, { cards: [card] });
    await ctx.db.query(`UPDATE cards SET data = '{"id":"broken"}'::jsonb WHERE id = $1`, [card.id]);
    const res = await sync(t);
    expect(res.cards).toEqual([]);
    expect(res.cursor).toBeGreaterThan(0);
  });
});
