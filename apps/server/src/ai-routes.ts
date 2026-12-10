import {
  AnalyzeRequestSchema,
  GlossRequestSchema,
  HighlightSchema,
  KnownWordSchema,
  cleanSentence,
  normalizeLemma,
} from "@marginalia/core";
import { Hono } from "hono";
import type { AppEnv, RouteDeps } from "./app-types";
import { buildAnalysis } from "./analysis";
import { HttpError } from "./http-error";
import { knownLemmas, setKnown } from "./users";
import { parseBody } from "./validate";

const TUTOR_DOWN = "The language service is unavailable, try again later";
const TUTOR_BAD = "The language service returned an unusable answer";

async function viaTutor<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    console.error("tutor failure:", error instanceof Error ? error.message : "unknown");
    throw new HttpError(502, TUTOR_DOWN);
  }
}

export function aiRoutes({ db, tutor, limiters }: RouteDeps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  const byUser = limiters.ai.middleware((c) => c.get("user").id);

  app.post("/analyze", byUser, async (c) => {
    const user = c.get("user");
    const body = await parseBody(c, AnalyzeRequestSchema);
    const result = await viaTutor(() => tutor.analyze(cleanSentence(body.text), user.level));
    const analysis = buildAnalysis(result, await knownLemmas(db, user.id));
    if (!analysis) throw new HttpError(502, TUTOR_BAD);
    return c.json(analysis);
  });

  app.post("/gloss", byUser, async (c) => {
    const body = await parseBody(c, GlossRequestSchema);
    const phrase = body.sentence.slice(body.start, body.end);
    const gloss = await viaTutor(() => tutor.gloss(body.sentence, phrase));
    const highlight = HighlightSchema.safeParse({ start: body.start, end: body.end, ...gloss });
    if (!highlight.success) throw new HttpError(502, TUTOR_BAD);
    return c.json(highlight.data);
  });

  app.post("/known", async (c) => {
    const body = await parseBody(c, KnownWordSchema);
    await setKnown(db, c.get("user").id, normalizeLemma(body.lemma), body.known);
    return c.json({ ok: true });
  });

  return app;
}
