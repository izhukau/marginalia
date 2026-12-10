import { describe, expect, it } from "vitest";
import { CardSchema, CredentialsSchema, GlossRequestSchema, createCard, isNewer, mergeCards } from "../src";

const NOW = 1_800_000_000_000;
const id = (n: number) => `5f0c1a52-58c6-4c8e-9d0b-0a4a3c6d1e${String(n).padStart(2, "0")}`;
const card = (n: number, updatedAt = NOW) => ({
  ...createCard({ sentence: "A quiet room.", translation: "Тихая комната.", highlights: [] }, id(n), NOW),
  updatedAt,
});

describe("CardSchema", () => {
  it("accepts a fresh card", () => {
    expect(CardSchema.safeParse(card(1)).success).toBe(true);
  });

  it("rejects highlights outside the sentence or inverted", () => {
    const outside = { ...card(1), highlights: [{ start: 2, end: 99, lemma: "quiet", partOfSpeech: "", translation: "" }] };
    const inverted = { ...card(1), highlights: [{ start: 5, end: 2, lemma: "quiet", partOfSpeech: "", translation: "" }] };
    expect(CardSchema.safeParse(outside).success).toBe(false);
    expect(CardSchema.safeParse(inverted).success).toBe(false);
  });
});

describe("request schemas", () => {
  it("lowercases emails and enforces password length", () => {
    expect(CredentialsSchema.parse({ email: "Me@Example.com", password: "longenough" }).email).toBe("me@example.com");
    expect(CredentialsSchema.safeParse({ email: "me@example.com", password: "short" }).success).toBe(false);
  });

  it("rejects gloss spans outside the sentence", () => {
    expect(GlossRequestSchema.safeParse({ sentence: "abc", start: 1, end: 9 }).success).toBe(false);
    expect(GlossRequestSchema.safeParse({ sentence: "abc", start: 0, end: 3 }).success).toBe(true);
  });
});

describe("mergeCards", () => {
  it("takes newer and unknown remote cards, keeps newer local ones", () => {
    const local = [card(1, NOW), card(2, NOW + 10)];
    const remote = [card(1, NOW + 5), card(2, NOW), card(3, NOW)];
    const merged = mergeCards(local, remote);
    expect(merged.changed.sort()).toEqual([id(1), id(3)]);
    expect(merged.cards.find((c) => c.id === id(1))?.updatedAt).toBe(NOW + 5);
    expect(merged.cards.find((c) => c.id === id(2))?.updatedAt).toBe(NOW + 10);
    expect(merged.cards).toHaveLength(3);
  });

  it("treats equal timestamps as unchanged", () => {
    expect(isNewer(card(1), card(1))).toBe(false);
    expect(isNewer(card(1), undefined)).toBe(true);
  });
});
