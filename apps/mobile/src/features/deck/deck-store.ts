// The local deck: source of truth on the device, mirrored to the server by sync.ts.
import {
  type Card, type CardDraft, CardSchema, type Grade, type Highlight, type Review, ReviewSchema, applyReview, createCard,
} from '@marginalia/core';
import { z } from 'zod';

import { readJson, writeJson } from '@/lib/json';
import { newId } from '@/lib/id';
import { storage } from '@/lib/storage';
import { createStore } from '@/lib/store';

const PersistedDeckSchema = z.object({
  cards: z.array(CardSchema),
  /** Cards changed locally and not yet accepted by the server. */
  pendingCardIds: z.array(z.string()),
  pendingReviews: z.array(ReviewSchema),
  cursor: z.number().int().nonnegative(),
});
type PersistedDeck = z.infer<typeof PersistedDeckSchema>;

export interface DeckState extends PersistedDeck {
  userId: string | null;
}

const EMPTY: PersistedDeck = { cards: [], pendingCardIds: [], pendingReviews: [], cursor: 0 };
const PERSIST_DELAY_MS = 250;
const keyFor = (userId: string) => `marginalia.deck.${userId}`;

export const deckStore = createStore<DeckState>({ ...EMPTY, userId: null });

let persistTimer: ReturnType<typeof setTimeout> | null = null;

function persistNow(): void {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = null;
  const { userId, ...deck } = deckStore.get();
  if (userId) writeJson(keyFor(userId), deck);
}

deckStore.subscribe(() => {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(persistNow, PERSIST_DELAY_MS);
});

export function openDeck(userId: string): void {
  persistNow();
  deckStore.set(() => ({ ...readJson(keyFor(userId), PersistedDeckSchema, EMPTY), userId }));
}

export function closeDeck(): void {
  persistNow();
  deckStore.set(() => ({ ...EMPTY, userId: null }));
}

/** Removes this account's cards from the device (they stay on the server). */
export function forgetDeck(userId: string): void {
  storage.remove(keyFor(userId));
}

const markPending = (ids: readonly string[], id: string): string[] => (ids.includes(id) ? [...ids] : [...ids, id]);

function replaceCard(state: DeckState, next: Card): DeckState {
  return {
    ...state,
    cards: state.cards.map((c) => (c.id === next.id ? next : c)),
    pendingCardIds: markPending(state.pendingCardIds, next.id),
  };
}

export function addCard(draft: CardDraft, now: number = Date.now()): Card {
  const card = createCard(draft, newId(), now);
  deckStore.set((s) => ({ ...s, cards: [card, ...s.cards], pendingCardIds: markPending(s.pendingCardIds, card.id) }));
  return card;
}

export function reviewCard(cardId: string, grade: Grade, now: number = Date.now()): void {
  const review: Review = { id: newId(), cardId, grade, reviewedAt: now };
  deckStore.set((s) => {
    const card = s.cards.find((c) => c.id === cardId);
    if (!card) return s;
    return { ...replaceCard(s, applyReview(card, grade, now)), pendingReviews: [...s.pendingReviews, review] };
  });
}

function updateCard(cardId: string, change: (card: Card) => Card): void {
  deckStore.set((s) => {
    const card = s.cards.find((c) => c.id === cardId);
    return card ? replaceCard(s, change(card)) : s;
  });
}

export function setCardHighlights(cardId: string, highlights: Highlight[], now: number = Date.now()): void {
  updateCard(cardId, (card) => ({ ...card, highlights, updatedAt: now }));
}

/** Soft delete: the tombstone syncs so other devices drop the card too. */
export function deleteCard(cardId: string, now: number = Date.now()): void {
  updateCard(cardId, (card) => ({ ...card, deleted: true, updatedAt: now }));
}

export const selectVisibleCards = (cards: readonly Card[]): Card[] => cards.filter((c) => !c.deleted);
