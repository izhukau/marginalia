// Card sync persistence: last-write-wins upserts stamped from a global sequence.
import { CardSchema, type Card, type Review, type SyncRequest, type SyncResponse } from "@marginalia/core";
import type { Db, Queryable } from "./db";

interface CardRow {
  data: unknown;
}

/** Inserts or replaces the user's card when newer. Rows owned by other users are never touched. */
async function upsertCard(tx: Queryable, userId: string, card: Card): Promise<void> {
  await tx.query(
    `INSERT INTO cards (id, user_id, updated_at, seq, deleted, data)
     VALUES ($1, $2, $3, nextval('card_seq'), $4, $5::jsonb)
     ON CONFLICT (id) DO UPDATE
       SET updated_at = EXCLUDED.updated_at, seq = EXCLUDED.seq, deleted = EXCLUDED.deleted, data = EXCLUDED.data
       WHERE cards.user_id = EXCLUDED.user_id AND EXCLUDED.updated_at > cards.updated_at`,
    [card.id, userId, card.updatedAt, card.deleted, JSON.stringify(card)],
  );
}

async function insertReview(tx: Queryable, userId: string, review: Review): Promise<void> {
  await tx.query(
    `INSERT INTO reviews (id, card_id, user_id, data)
     SELECT $1, $2, $3, $4::jsonb
     WHERE EXISTS (SELECT 1 FROM cards WHERE id = $2 AND user_id = $3)
     ON CONFLICT (id) DO NOTHING`,
    [review.id, review.cardId, userId, JSON.stringify(review)],
  );
}

function readCards(rows: readonly CardRow[]): Card[] {
  const cards: Card[] = [];
  for (const row of rows) {
    const parsed = CardSchema.safeParse(row.data);
    if (parsed.success) cards.push(parsed.data);
    else console.error("skipping stored card that no longer validates");
  }
  return cards;
}

export function syncCards(db: Db, userId: string, request: SyncRequest): Promise<SyncResponse> {
  return db.transaction(async (tx) => {
    for (const card of request.cards) await upsertCard(tx, userId, card);
    for (const review of request.reviews) await insertReview(tx, userId, review);
    const changed = await tx.query<CardRow>(
      "SELECT data FROM cards WHERE user_id = $1 AND seq > $2 ORDER BY seq",
      [userId, request.cursor],
    );
    const top = await tx.query<{ max: string | number | null }>(
      "SELECT MAX(seq) AS max FROM cards WHERE user_id = $1",
      [userId],
    );
    const max = Number(top.rows[0]?.max ?? 0);
    return { cursor: Math.max(request.cursor, max), cards: readCards(changed.rows) };
  });
}
