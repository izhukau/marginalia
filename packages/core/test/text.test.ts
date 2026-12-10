import { describe, expect, it } from "vitest";
import {
  addHighlight, cleanSentence, highlightAt, locateSpan, normalizeLemma, removeHighlight, segment, wordSpans,
  type Highlight,
} from "../src";

const SENTENCE = "She didn't give up, despite the well-known odds.";
const hl = (start: number, end: number, lemma = "x"): Highlight => ({ start, end, lemma, partOfSpeech: "", translation: "" });

describe("wordSpans", () => {
  it("keeps apostrophes and hyphens inside words", () => {
    const words = wordSpans(SENTENCE).map((s) => SENTENCE.slice(s.start, s.end));
    expect(words).toEqual(["She", "didn't", "give", "up", "despite", "the", "well-known", "odds"]);
  });
});

describe("locateSpan", () => {
  it("finds a phrase ignoring case", () => {
    const span = locateSpan(SENTENCE, "Give Up");
    expect(span && SENTENCE.slice(span.start, span.end)).toBe("give up");
  });

  it("matches whole words only", () => {
    expect(locateSpan("The cathedral has a cat.", "cat")).toEqual({ start: 20, end: 23 });
    expect(locateSpan("The cathedral.", "cat")).toBeNull();
  });

  it("skips occurrences that are already taken", () => {
    const first = locateSpan("run and run", "run");
    expect(locateSpan("run and run", "run", first ? [first] : [])).toEqual({ start: 8, end: 11 });
  });

  it("returns null for empty or missing needles", () => {
    expect(locateSpan(SENTENCE, "  ")).toBeNull();
    expect(locateSpan(SENTENCE, "absent")).toBeNull();
  });
});

describe("highlight editing", () => {
  it("adds in order and replaces overlaps without mutating", () => {
    const start = [hl(10, 14, "give")];
    const next = addHighlight(start, hl(10, 17, "give up"));
    expect(next.map((h) => h.lemma)).toEqual(["give up"]);
    expect(start).toHaveLength(1);
    expect(addHighlight(next, hl(0, 3, "she")).map((h) => h.start)).toEqual([0, 10]);
  });

  it("removes and looks up by overlap", () => {
    const list = [hl(0, 3), hl(10, 17)];
    expect(highlightAt(list, { start: 15, end: 17 })).toBe(list[1]);
    expect(highlightAt(list, { start: 4, end: 9 })).toBeNull();
    expect(removeHighlight(list, { start: 15, end: 17 })).toEqual([list[0]]);
  });
});

describe("segment", () => {
  it("reassembles to the original sentence", () => {
    expect(segment(SENTENCE, []).map((s) => s.text).join("")).toBe(SENTENCE);
  });

  it("tags every piece inside a phrase highlight, including the space", () => {
    const phrase = hl(11, 18, "give up");
    const tagged = segment(SENTENCE, [phrase]).filter((s) => s.highlight);
    expect(tagged.map((s) => s.text)).toEqual(["give", " ", "up"]);
    expect(tagged.map((s) => s.isWord)).toEqual([true, false, true]);
  });

  it("handles leading punctuation and empty input", () => {
    expect(segment("“Hi”", []).map((s) => s.text)).toEqual(["“", "Hi", "”"]);
    expect(segment("", [])).toEqual([]);
  });
});

describe("normalizing", () => {
  it("normalizes lemmas and whitespace", () => {
    expect(normalizeLemma("  Don’t   Mind ")).toBe("don't mind");
    expect(cleanSentence("  a \n b  ")).toBe("a b");
  });
});
