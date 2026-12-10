import { type Card, isDue, isMature, isNew } from '@marginalia/core';

export interface DeckStats {
  total: number;
  due: number;
  fresh: number;
  learning: number;
  mature: number;
  reviewedToday: number;
}

function startOfDay(now: number): number {
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
}

export function deckStats(cards: readonly Card[], now: number): DeckStats {
  const live = cards.filter((c) => !c.deleted);
  const today = startOfDay(now);
  return {
    total: live.length,
    due: live.filter((c) => isDue(c, now)).length,
    fresh: live.filter(isNew).length,
    learning: live.filter((c) => !isNew(c) && !isMature(c)).length,
    mature: live.filter(isMature).length,
    reviewedToday: live.filter((c) => (c.srs.lastReviewedAt ?? 0) >= today).length,
  };
}

export function nextDueAt(cards: readonly Card[]): number | null {
  const times = cards.filter((c) => !c.deleted).map((c) => c.srs.due);
  return times.length ? Math.min(...times) : null;
}
