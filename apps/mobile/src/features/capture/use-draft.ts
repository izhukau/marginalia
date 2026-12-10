// A card being prepared: analyzed sentence plus the highlights the learner confirms.
import {
  type Analysis, AnalysisSchema, type Highlight, HighlightSchema, type Segment, type Span, addHighlight, highlightAt,
  removeHighlight,
} from '@marginalia/core';
import { useState } from 'react';
import { z } from 'zod';

import { apiTarget, handleAuthFailure } from '@/features/auth/session';
import { errorMessage, request } from '@/lib/api';

type Status = 'idle' | 'analyzing' | 'ready';

/** Teaches the server which words this learner already knows, so it stops suggesting them. */
function reportKnown(lemma: string, known: boolean): void {
  // Fire and forget: a lost report only costs one repeated suggestion later.
  request(apiTarget(), '/api/known', { method: 'POST', body: { lemma, known }, schema: z.unknown() }).catch(() => undefined);
}

export function useDraft() {
  const [status, setStatus] = useState<Status>('idle');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [pending, setPending] = useState<Span | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fail = async (cause: unknown) => {
    setError(errorMessage(cause));
    await handleAuthFailure(cause);
  };

  const analyze = async (text: string) => {
    if (!text.trim() || status === 'analyzing') return;
    setStatus('analyzing');
    setError(null);
    try {
      const result = await request(apiTarget(), '/api/analyze', { method: 'POST', body: { text }, schema: AnalysisSchema });
      setAnalysis(result);
      setHighlights(result.highlights);
      setStatus('ready');
    } catch (cause) {
      setStatus('idle');
      await fail(cause);
    }
  };

  const toggleWord = async (word: Segment) => {
    if (!analysis || pending) return;
    setError(null);
    const existing = highlightAt(highlights, word);
    if (existing) {
      setHighlights(removeHighlight(highlights, existing));
      reportKnown(existing.lemma, true);
      return;
    }
    const span = { start: word.start, end: word.end };
    setPending(span);
    try {
      const gloss = await request(apiTarget(), '/api/gloss', {
        method: 'POST',
        body: { sentence: analysis.sentence, ...span },
        schema: HighlightSchema,
      });
      setHighlights((current) => addHighlight(current, gloss));
      reportKnown(gloss.lemma, false);
    } catch (cause) {
      await fail(cause);
    } finally {
      setPending(null);
    }
  };

  const reset = () => {
    setStatus('idle');
    setAnalysis(null);
    setHighlights([]);
    setPending(null);
    setError(null);
  };

  return { status, analysis, highlights, pending, error, analyze, toggleWord, reset };
}
