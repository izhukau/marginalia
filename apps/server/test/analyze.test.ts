import type { Analysis, Highlight } from "@marginalia/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { json, makeCtx, register, type TestCtx } from "./helpers";

let ctx: TestCtx;
let token: string;
beforeAll(async () => {
  ctx = await makeCtx();
  token = (await register(ctx)).token;
});
afterAll(() => ctx.db.close());

const word = (text: string, lemma = text.toLowerCase()) => ({ text, lemma, partOfSpeech: "noun", translation: "перевод" });
const analyze = (text: string) => ctx.app.request("/api/analyze", json({ text }, token));

describe("analyze", () => {
  it("locates spans in the cleaned sentence, sorts by start and passes level", async () => {
    ctx.tutor.nextAnalysis = {
      sentence: "  The  fox   jumped over the   fence. ",
      translation: "Лиса перепрыгнула забор.",
      words: [word("fence"), word("jumped", "jump")],
    };
    const res = await analyze("the fox jumped over the fence");
    expect(res.status).toBe(200);
    const body = (await res.json()) as Analysis;
    expect(body.sentence).toBe("The fox jumped over the fence.");
    expect(body.highlights.map((h: Highlight) => body.sentence.slice(h.start, h.end))).toEqual(["jumped", "fence"]);
    expect(body.highlights[0]?.lemma).toBe("jump");
    expect(ctx.tutor.analyzeCalls.at(-1)).toEqual({ text: "the fox jumped over the fence", level: "B1" });
  });

  it("cleans whitespace in the input before calling the tutor", async () => {
    ctx.tutor.nextAnalysis = { sentence: "Hi there.", translation: "Привет.", words: [] };
    await analyze("  Hi \n  there  ");
    expect(ctx.tutor.analyzeCalls.at(-1)?.text).toBe("Hi there");
  });

  it("drops words that are not found in the sentence or are invalid", async () => {
    ctx.tutor.nextAnalysis = {
      sentence: "A cat sat.",
      translation: "Кот сидел.",
      words: [word("dog"), word("cat"), { ...word("sat"), lemma: "" }, word("")],
    };
    const body = (await (await analyze("A cat sat")).json()) as Analysis;
    expect(body.highlights).toHaveLength(1);
    expect(body.highlights[0]?.lemma).toBe("cat");
  });

  it("places repeated words on distinct occurrences", async () => {
    ctx.tutor.nextAnalysis = { sentence: "Bank by the bank.", translation: "Т.", words: [word("bank"), word("bank")] };
    const body = (await (await analyze("Bank by the bank")).json()) as Analysis;
    expect(body.highlights.map((h) => h.start)).toEqual([0, 12]);
  });

  it("filters known words by normalized lemma and unfilters when removed", async () => {
    ctx.tutor.nextAnalysis = { sentence: "She was reluctant.", translation: "Она неохотно.", words: [word("reluctant", "Reluctant")] };
    await ctx.app.request("/api/known", json({ lemma: "  RELUCTANT ", known: true }, token));
    expect(((await (await analyze("x")).json()) as Analysis).highlights).toEqual([]);
    await ctx.app.request("/api/known", json({ lemma: "reluctant", known: false }, token));
    expect(((await (await analyze("x")).json()) as Analysis).highlights).toHaveLength(1);
  });

  it("known words are per user", async () => {
    const other = await register(ctx, "other@example.com");
    await ctx.app.request("/api/known", json({ lemma: "cat", known: true }, other.token));
    ctx.tutor.nextAnalysis = { sentence: "A cat.", translation: "Т.", words: [word("cat")] };
    expect(((await (await analyze("A cat")).json()) as Analysis).highlights).toHaveLength(1);
  });

  it("caps highlights at the card limit", async () => {
    const words = Array.from({ length: 14 }, (_, i) => `w${i}`);
    ctx.tutor.nextAnalysis = { sentence: words.join(" "), translation: "Т.", words: words.map((w) => word(w)) };
    const body = (await (await analyze("many")).json()) as Analysis;
    expect(body.highlights).toHaveLength(12);
  });

  it("maps tutor failure to 502 without leaking details", async () => {
    ctx.tutor.nextAnalysis = new Error("sk-secret exploded");
    const res = await analyze("anything");
    expect(res.status).toBe(502);
    expect(JSON.stringify(await res.json())).not.toContain("sk-secret");
  });

  it("maps an unusable tutor sentence to 502", async () => {
    ctx.tutor.nextAnalysis = { sentence: "   ", translation: "Т.", words: [] };
    expect((await analyze("anything")).status).toBe(502);
  });

  it("validates input and requires auth", async () => {
    expect((await ctx.app.request("/api/analyze", json({ text: "   " }, token))).status).toBe(400);
    expect((await ctx.app.request("/api/analyze", json({ text: "x".repeat(601) }, token))).status).toBe(400);
    expect((await ctx.app.request("/api/analyze", json({ text: "hi" }))).status).toBe(401);
  });

  it("rate limits per user at 60/min", async () => {
    const limited = await makeCtx();
    const user = await register(limited);
    limited.tutor.nextAnalysis = { sentence: "Hi.", translation: "Привет.", words: [] };
    const call = () => limited.app.request("/api/analyze", json({ text: "Hi" }, user.token));
    for (let i = 0; i < 60; i += 1) expect((await call()).status).toBe(200);
    expect((await call()).status).toBe(429);
    const second = await register(limited, "second@example.com");
    const res = await limited.app.request("/api/analyze", json({ text: "Hi" }, second.token));
    expect(res.status).toBe(200);
    await limited.db.close();
  });
});

describe("gloss", () => {
  it("returns a highlight for the selected span", async () => {
    ctx.tutor.nextGloss = { lemma: "give up", partOfSpeech: "phrasal verb", translation: "сдаваться" };
    const res = await ctx.app.request("/api/gloss", json({ sentence: "Never give up now.", start: 6, end: 13 }, token));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ start: 6, end: 13, lemma: "give up", partOfSpeech: "phrasal verb", translation: "сдаваться" });
    expect(ctx.tutor.glossCalls.at(-1)).toEqual({ sentence: "Never give up now.", phrase: "give up" });
  });

  it("rejects spans outside the sentence", async () => {
    const res = await ctx.app.request("/api/gloss", json({ sentence: "Short.", start: 2, end: 99 }, token));
    expect(res.status).toBe(400);
  });

  it("maps tutor failure to 502 and invalid gloss to 502", async () => {
    ctx.tutor.nextGloss = new Error("boom");
    const body = { sentence: "Hello world.", start: 0, end: 5 };
    expect((await ctx.app.request("/api/gloss", json(body, token))).status).toBe(502);
    ctx.tutor.nextGloss = { lemma: "", partOfSpeech: "x", translation: "y" };
    expect((await ctx.app.request("/api/gloss", json(body, token))).status).toBe(502);
  });

  it("requires auth", async () => {
    const res = await ctx.app.request("/api/gloss", json({ sentence: "Hello.", start: 0, end: 5 }));
    expect(res.status).toBe(401);
  });
});

describe("known", () => {
  it("is idempotent and validates", async () => {
    const body = { lemma: "Word", known: true };
    expect(await (await ctx.app.request("/api/known", json(body, token))).json()).toEqual({ ok: true });
    expect((await ctx.app.request("/api/known", json(body, token))).status).toBe(200);
    const rows = await ctx.db.query("SELECT lemma FROM known_words WHERE lemma = 'word'");
    expect(rows.rows).toHaveLength(1);
    expect((await ctx.app.request("/api/known", json({ lemma: "", known: true }, token))).status).toBe(400);
    expect((await ctx.app.request("/api/known", json({ lemma: "a", known: true }))).status).toBe(401);
  });
});
