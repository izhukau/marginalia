// Shared data model and API contract. Every boundary (HTTP, storage) validates with these.
import { z } from "zod";

export const LIMITS = {
  sentence: 600,
  translation: 800,
  source: 120,
  highlightsPerCard: 12,
  syncBatch: 500,
} as const;

export const LEVELS = ["A2", "B1", "B2", "C1"] as const;
export const LevelSchema = z.enum(LEVELS);
export type Level = z.infer<typeof LevelSchema>;

export const GRADES = ["again", "hard", "good", "easy"] as const;
export const GradeSchema = z.enum(GRADES);
export type Grade = z.infer<typeof GradeSchema>;

const timestamp = z.number().int().nonnegative();

/** A span of the sentence the learner does not know yet, with its meaning in this context. */
export const HighlightSchema = z
  .object({
    start: z.number().int().nonnegative(),
    end: z.number().int().positive(),
    lemma: z.string().trim().min(1).max(80),
    partOfSpeech: z.string().trim().max(40),
    translation: z.string().trim().max(200),
  })
  .refine((h) => h.end > h.start, { message: "end must be after start" });
export type Highlight = z.infer<typeof HighlightSchema>;

export const SrsStateSchema = z.object({
  due: timestamp,
  interval: z.number().nonnegative(),
  repetitions: z.number().int().nonnegative(),
  easeFactor: z.number().min(1.3).max(5),
  lapses: z.number().int().nonnegative(),
  lastReviewedAt: timestamp.nullable(),
});
export type SrsState = z.infer<typeof SrsStateSchema>;

export const CardSchema = z
  .object({
    id: z.uuid(),
    sentence: z.string().trim().min(1).max(LIMITS.sentence),
    translation: z.string().trim().max(LIMITS.translation),
    highlights: z.array(HighlightSchema).max(LIMITS.highlightsPerCard),
    source: z.string().trim().max(LIMITS.source),
    createdAt: timestamp,
    updatedAt: timestamp,
    deleted: z.boolean(),
    srs: SrsStateSchema,
  })
  .refine((c) => c.highlights.every((h) => h.end <= c.sentence.length), {
    message: "highlight outside the sentence",
  });
export type Card = z.infer<typeof CardSchema>;

export const ReviewSchema = z.object({
  id: z.uuid(),
  cardId: z.uuid(),
  grade: GradeSchema,
  reviewedAt: timestamp,
});
export type Review = z.infer<typeof ReviewSchema>;

// ---- HTTP contract ----

export const CredentialsSchema = z.object({
  email: z.email().max(254).transform((e) => e.toLowerCase()),
  password: z.string().min(8).max(200),
  inviteCode: z.string().max(200).optional(),
});
export type Credentials = z.input<typeof CredentialsSchema>;

export const UserSchema = z.object({ id: z.string(), email: z.string(), level: LevelSchema });
export type User = z.infer<typeof UserSchema>;

export const SessionSchema = z.object({ token: z.string().min(20), user: UserSchema });
export type Session = z.infer<typeof SessionSchema>;

export const ProfileUpdateSchema = z.object({ level: LevelSchema });

export const AnalyzeRequestSchema = z.object({ text: z.string().trim().min(1).max(LIMITS.sentence) });
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

/** A sentence ready to become a card: cleaned text, Russian translation, suggested unknown words. */
export const AnalysisSchema = z.object({
  sentence: z.string().trim().min(1).max(LIMITS.sentence),
  translation: z.string().trim().max(LIMITS.translation),
  highlights: z.array(HighlightSchema).max(LIMITS.highlightsPerCard),
});
export type Analysis = z.infer<typeof AnalysisSchema>;

export const GlossRequestSchema = z
  .object({
    sentence: z.string().min(1).max(LIMITS.sentence),
    start: z.number().int().nonnegative(),
    end: z.number().int().positive(),
  })
  .refine((g) => g.start < g.end && g.end <= g.sentence.length, { message: "span outside the sentence" });
export type GlossRequest = z.infer<typeof GlossRequestSchema>;

export const KnownWordSchema = z.object({ lemma: z.string().trim().min(1).max(80), known: z.boolean() });
export type KnownWord = z.infer<typeof KnownWordSchema>;

export const SyncRequestSchema = z.object({
  cursor: z.number().int().nonnegative(),
  cards: z.array(CardSchema).max(LIMITS.syncBatch),
  reviews: z.array(ReviewSchema).max(LIMITS.syncBatch),
});
export type SyncRequest = z.infer<typeof SyncRequestSchema>;

export const SyncResponseSchema = z.object({
  cursor: z.number().int().nonnegative(),
  cards: z.array(CardSchema),
});
export type SyncResponse = z.infer<typeof SyncResponseSchema>;

export const ErrorSchema = z.object({ error: z.string() });
