// Pushes local changes and pulls remote ones. Last write wins per card.
import { LIMITS, SyncResponseSchema, mergeCards } from '@marginalia/core';
import { AppState } from 'react-native';

import { apiTarget, handleAuthFailure } from '@/features/auth/session';
import { errorMessage, request } from '@/lib/api';
import { createStore } from '@/lib/store';

import { type DeckState, deckStore } from './deck-store';

export interface SyncState {
  status: 'idle' | 'syncing' | 'error';
  lastSyncedAt: number | null;
  error: string | null;
}

export const syncStore = createStore<SyncState>({ status: 'idle', lastSyncedAt: null, error: null });

const AUTO_SYNC_DELAY_MS = 1500;
let inFlight: Promise<void> | null = null;
let autoTimer: ReturnType<typeof setTimeout> | null = null;

function hasPending(state: DeckState): boolean {
  return state.pendingCardIds.length > 0 || state.pendingReviews.length > 0;
}

async function runSync(): Promise<void> {
  const before = deckStore.get();
  if (!before.userId) return;
  const cards = before.cards.filter((c) => before.pendingCardIds.includes(c.id)).slice(0, LIMITS.syncBatch);
  const reviews = before.pendingReviews.slice(0, LIMITS.syncBatch);

  const response = await request(apiTarget(), '/api/sync', {
    method: 'POST',
    body: { cursor: before.cursor, cards, reviews },
    schema: SyncResponseSchema,
  });

  const sentAt = new Map(cards.map((c) => [c.id, c.updatedAt]));
  const sentReviews = new Set(reviews.map((r) => r.id));
  deckStore.set((s) => {
    if (s.userId !== before.userId) return s; // signed out or switched account mid-flight
    const current = new Map(s.cards.map((c) => [c.id, c]));
    // A card edited again while the request was in the air stays pending.
    const stillPending = s.pendingCardIds.filter((id) => current.get(id)?.updatedAt !== sentAt.get(id));
    return {
      ...s,
      cards: mergeCards(s.cards, response.cards).cards,
      pendingCardIds: stillPending,
      pendingReviews: s.pendingReviews.filter((r) => !sentReviews.has(r.id)),
      cursor: response.cursor,
    };
  });
}

/** Safe to call often: concurrent calls share one request. */
export function syncNow(): Promise<void> {
  if (inFlight) return inFlight;
  syncStore.set((s) => ({ ...s, status: 'syncing', error: null }));
  inFlight = runSync()
    .then(() => syncStore.set(() => ({ status: 'idle', lastSyncedAt: Date.now(), error: null })))
    .catch(async (error: unknown) => {
      syncStore.set((s) => ({ ...s, status: 'error', error: errorMessage(error) }));
      await handleAuthFailure(error);
    })
    .finally(() => {
      inFlight = null;
      if (hasPending(deckStore.get()) && syncStore.get().status !== 'error') scheduleSync();
    });
  return inFlight;
}

function scheduleSync(): void {
  if (autoTimer) clearTimeout(autoTimer);
  autoTimer = setTimeout(() => void syncNow(), AUTO_SYNC_DELAY_MS);
}

/** Starts background syncing for the open deck. Returns a stop function. */
export function startAutoSync(): () => void {
  void syncNow();
  const unsubscribe = deckStore.subscribe(() => {
    if (hasPending(deckStore.get()) && !inFlight) scheduleSync();
  });
  const appState = AppState.addEventListener('change', (next) => {
    if (next === 'active') void syncNow();
  });
  return () => {
    unsubscribe();
    appState.remove();
    if (autoTimer) clearTimeout(autoTimer);
  };
}
