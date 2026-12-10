import { describe, expect, it } from "vitest";
import {
  DAY_MS, applyReview, createCard, dueCards, formatInterval, isDue, isMature, isNew, previewIntervals,
} from "../src";

const NOW = 1_800_000_000_000;
const ID = "5f0c1a52-58c6-4c8e-9d0b-0a4a3c6d1e11";
const draft = { sentence: " He gave a reluctant shrug. ", translation: "Он неохотно пожал плечами.", highlights: [] };

describe("createCard", () => {
  it("creates a new card that is due immediately", () => {
    const card = createCard(draft, ID, NOW);
    expect(card.sentence).toBe("He gave a reluctant shrug.");
    expect(card.source).toBe("");
    expect(isNew(card)).toBe(true);
    expect(isDue(card, NOW)).toBe(true);
  });
});

describe("applyReview", () => {
  const card = createCard(draft, ID, NOW);

  it("does not mutate the input", () => {
    const before = structuredClone(card);
    applyReview(card, "good", NOW);
    expect(card).toEqual(before);
  });

  it("walks the 1d, 6d, ease ladder on good answers", () => {
    const first = applyReview(card, "good", NOW);
    expect(first.srs.interval).toBe(1);
    expect(first.srs.due).toBe(NOW + DAY_MS);
    const second = applyReview(first, "good", NOW);
    expect(second.srs.interval).toBe(6);
    const third = applyReview(second, "good", NOW);
    expect(third.srs.interval).toBe(Math.round(6 * second.srs.easeFactor));
    expect(third.updatedAt).toBe(NOW);
  });

  it("gives easy a head start", () => {
    const first = applyReview(card, "easy", NOW);
    expect(first.srs.interval).toBe(3);
    expect(applyReview(first, "easy", NOW).srs.interval).toBe(10);
  });

  it("resets a failed card to a ten minute step and counts the lapse", () => {
    const learned = applyReview(applyReview(card, "good", NOW), "good", NOW);
    const failed = applyReview(learned, "again", NOW);
    expect(failed.srs.repetitions).toBe(0);
    expect(failed.srs.lapses).toBe(1);
    expect(failed.srs.due).toBe(NOW + 10 * 60_000);
    expect(failed.srs.easeFactor).toBeLessThan(learned.srs.easeFactor);
  });

  it("never drops ease below the floor", () => {
    let c = card;
    for (let i = 0; i < 30; i += 1) c = applyReview(c, "again", NOW);
    expect(c.srs.easeFactor).toBeCloseTo(1.3);
  });

  it("grows hard answers slowly", () => {
    let c = applyReview(applyReview(card, "good", NOW), "good", NOW);
    c = applyReview(c, "hard", NOW);
    expect(c.srs.interval).toBe(7);
  });

  it("marks long intervals mature", () => {
    let c = card;
    for (let i = 0; i < 4; i += 1) c = applyReview(c, "good", NOW);
    expect(isMature(c)).toBe(true);
    expect(isMature(card)).toBe(false);
  });
});

describe("dueCards", () => {
  it("returns due, non-deleted cards with the most overdue first", () => {
    const a = createCard(draft, ID, NOW - 5000);
    const b = { ...createCard(draft, ID.replace("11", "12"), NOW - 9000) };
    const later = applyReview(createCard(draft, ID.replace("11", "13"), NOW), "good", NOW);
    const gone = { ...createCard(draft, ID.replace("11", "14"), NOW - 99_000), deleted: true };
    expect(dueCards([a, b, later, gone], NOW).map((c) => c.id)).toEqual([b.id, a.id]);
  });
});

describe("interval labels", () => {
  it("formats across units", () => {
    expect(formatInterval(10 / 1440)).toBe("10m");
    expect(formatInterval(0.25)).toBe("6h");
    expect(formatInterval(0.999)).toBe("1d");
    expect(formatInterval(6)).toBe("6d");
    expect(formatInterval(90)).toBe("3mo");
    expect(formatInterval(730)).toBe("2.0y");
  });

  it("previews every answer for a new card", () => {
    expect(previewIntervals(createCard(draft, ID, NOW).srs)).toEqual({ again: "10m", hard: "1d", good: "1d", easy: "3d" });
  });
});
