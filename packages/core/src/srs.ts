// Spaced repetition (SM-2 variant, same schedule as vengly/Anki defaults). Pure functions.
import type { Card, Grade, Highlight, SrsState } from "./schema";

export const DAY_MS = 86_400_000;
const MIN_EASE = 1.3;
const START_EASE = 2.5;
const LEARN_STEP_DAYS = 10 / 1440; // a failed card comes back in 10 minutes
const MATURE_DAYS = 21;

const QUALITY: Record<Grade, number> = { again: 2, hard: 3, good: 4, easy: 5 };

export function newSrsState(now: number): SrsState {
  return { due: now, interval: 0, repetitions: 0, easeFactor: START_EASE, lapses: 0, lastReviewedAt: null };
}

export interface CardDraft {
  sentence: string;
  translation: string;
  highlights: Highlight[];
  source?: string;
}

export function createCard(draft: CardDraft, id: string, now: number): Card {
  return {
    id,
    sentence: draft.sentence.trim(),
    translation: draft.translation.trim(),
    highlights: draft.highlights,
    source: draft.source?.trim() ?? "",
    createdAt: now,
    updatedAt: now,
    deleted: false,
    srs: newSrsState(now),
  };
}

function nextInterval(state: SrsState, grade: Grade): number {
  if (grade === "again") return LEARN_STEP_DAYS;
  const repetitions = state.repetitions + 1;
  if (repetitions === 1) return grade === "easy" ? 3 : 1;
  if (repetitions === 2) return grade === "easy" ? 10 : 6;
  const factor = grade === "hard" ? 1.2 : state.easeFactor;
  return Math.max(1, Math.round(state.interval * factor));
}

export function schedule(state: SrsState, grade: Grade, now: number): SrsState {
  const q = QUALITY[grade];
  const failed = grade === "again";
  const interval = nextInterval(state, grade);
  const easeFactor = Math.max(MIN_EASE, state.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  return {
    due: Math.round(now + interval * DAY_MS),
    interval,
    repetitions: failed ? 0 : state.repetitions + 1,
    easeFactor,
    lapses: state.lapses + (failed ? 1 : 0),
    lastReviewedAt: now,
  };
}

/** Returns a new card with its schedule advanced. Never mutates the input. */
export function applyReview(card: Card, grade: Grade, now: number): Card {
  return { ...card, srs: schedule(card.srs, grade, now), updatedAt: now };
}

export function isDue(card: Card, now: number): boolean {
  return !card.deleted && card.srs.due <= now;
}

export function isNew(card: Card): boolean {
  return card.srs.lastReviewedAt === null;
}

export function isMature(card: Card): boolean {
  return card.srs.interval >= MATURE_DAYS;
}

/** Due cards, most overdue first. */
export function dueCards(cards: readonly Card[], now: number): Card[] {
  return cards.filter((c) => isDue(c, now)).sort((a, b) => a.srs.due - b.srs.due);
}

export function formatInterval(days: number): string {
  const minutes = Math.round(days * 1440);
  if (minutes < 60) return `${Math.max(1, minutes)}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  if (days < 30) return `${Math.max(1, Math.round(days))}d`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${(days / 365).toFixed(1)}y`;
}

/** What each answer button would do, for the labels under them. */
export function previewIntervals(state: SrsState): Record<Grade, string> {
  return {
    again: formatInterval(nextInterval(state, "again")),
    hard: formatInterval(nextInterval(state, "hard")),
    good: formatInterval(nextInterval(state, "good")),
    easy: formatInterval(nextInterval(state, "easy")),
  };
}
