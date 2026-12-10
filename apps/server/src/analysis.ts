// Turns raw tutor output into a validated Analysis anchored to the cleaned sentence.
import {
  AnalysisSchema,
  HighlightSchema,
  LIMITS,
  cleanSentence,
  locateSpan,
  normalizeLemma,
  type Analysis,
  type Highlight,
  type Span,
} from "@marginalia/core";
import type { TutorAnalysis } from "./tutor";

/** Returns null when the result cannot form a valid analysis. */
export function buildAnalysis(result: TutorAnalysis, known: ReadonlySet<string>): Analysis | null {
  const sentence = cleanSentence(result.sentence);
  const taken: Span[] = [];
  const found: Highlight[] = [];
  for (const word of result.words) {
    if (known.has(normalizeLemma(word.lemma))) continue;
    const span = locateSpan(sentence, word.text, taken);
    if (!span) continue;
    const highlight = HighlightSchema.safeParse({
      ...span,
      lemma: word.lemma,
      partOfSpeech: word.partOfSpeech,
      translation: word.translation,
    });
    if (!highlight.success) continue;
    taken.push(span);
    found.push(highlight.data);
  }
  const highlights = found.sort((a, b) => a.start - b.start).slice(0, LIMITS.highlightsPerCard);
  const analysis = AnalysisSchema.safeParse({ sentence, translation: result.translation, highlights });
  return analysis.success ? analysis.data : null;
}
