// Sentence tokenizing and highlight editing. Pure functions over character offsets.
import type { Highlight } from "./schema";

export interface Span {
  start: number;
  end: number;
}

export interface Segment extends Span {
  text: string;
  isWord: boolean;
  /** The highlight covering this piece of text, if any. */
  highlight: Highlight | null;
}

const LETTER = "A-Za-z0-9\\u00C0-\\u024F";
const WORD_SOURCE = `[${LETTER}]+(?:['’-][${LETTER}]+)*`;
const LETTER_RE = new RegExp(`[${LETTER}]`);

export function normalizeLemma(text: string): string {
  return text.trim().toLowerCase().replace(/’/g, "'").replace(/\s+/g, " ");
}

/** Collapses whitespace so offsets are stable between the server and the app. */
export function cleanSentence(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function wordSpans(sentence: string): Span[] {
  const re = new RegExp(WORD_SOURCE, "g");
  return Array.from(sentence.matchAll(re), (m) => ({ start: m.index, end: m.index + m[0].length }));
}

function overlaps(a: Span, b: Span): boolean {
  return a.start < b.end && b.start < a.end;
}

function isBoundary(sentence: string, index: number): boolean {
  const char = sentence[index];
  return char === undefined || !LETTER_RE.test(char);
}

/** Finds `needle` as whole words in `sentence`, ignoring case. Skips spans listed in `taken`. */
export function locateSpan(sentence: string, needle: string, taken: readonly Span[] = []): Span | null {
  const target = needle.trim().toLowerCase();
  if (!target) return null;
  const haystack = sentence.toLowerCase();
  let from = 0;
  while (from <= haystack.length - target.length) {
    const start = haystack.indexOf(target, from);
    if (start === -1) return null;
    const span = { start, end: start + target.length };
    const whole = isBoundary(sentence, start - 1) && isBoundary(sentence, span.end);
    if (whole && !taken.some((t) => overlaps(t, span))) return span;
    from = start + 1;
  }
  return null;
}

export function highlightAt(highlights: readonly Highlight[], span: Span): Highlight | null {
  return highlights.find((h) => overlaps(h, span)) ?? null;
}

/** Adds a highlight, replacing any it overlaps. Returns a new sorted array. */
export function addHighlight(highlights: readonly Highlight[], added: Highlight): Highlight[] {
  return [...highlights.filter((h) => !overlaps(h, added)), added].sort((a, b) => a.start - b.start);
}

export function removeHighlight(highlights: readonly Highlight[], span: Span): Highlight[] {
  return highlights.filter((h) => !overlaps(h, span));
}

/** Splits a sentence into words and the text between them, each tagged with its highlight. */
export function segment(sentence: string, highlights: readonly Highlight[]): Segment[] {
  const segments: Segment[] = [];
  const push = (start: number, end: number, isWord: boolean) => {
    if (end <= start) return;
    const span = { start, end };
    const covering = highlights.find((h) => h.start <= start && end <= h.end) ?? null;
    segments.push({ ...span, text: sentence.slice(start, end), isWord, highlight: covering });
  };
  let cursor = 0;
  for (const word of wordSpans(sentence)) {
    push(cursor, word.start, false);
    push(word.start, word.end, true);
    cursor = word.end;
  }
  push(cursor, sentence.length, false);
  return segments;
}
