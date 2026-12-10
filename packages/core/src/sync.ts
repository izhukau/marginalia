// Last-write-wins merge used by both the app and the server.
import type { Card } from "./schema";

/** True when `incoming` should replace `existing`. */
export function isNewer(incoming: Card, existing: Card | undefined): boolean {
  return !existing || incoming.updatedAt > existing.updatedAt;
}

export interface MergeResult {
  cards: Card[];
  /** Ids whose local copy was replaced or created by the remote one. */
  changed: string[];
}

export function mergeCards(local: readonly Card[], remote: readonly Card[]): MergeResult {
  const byId = new Map(local.map((c) => [c.id, c]));
  const changed: string[] = [];
  for (const card of remote) {
    if (isNewer(card, byId.get(card.id))) {
      byId.set(card.id, card);
      changed.push(card.id);
    }
  }
  return { cards: [...byId.values()], changed };
}
