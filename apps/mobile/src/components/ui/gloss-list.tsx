// Margin notes: each highlighted word with its meaning in this sentence.
import type { Highlight } from '@marginalia/core';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Txt } from './txt';

interface GlossListProps {
  sentence: string;
  highlights: readonly Highlight[];
}

export function GlossList({ sentence, highlights }: GlossListProps) {
  const theme = useTheme();
  if (highlights.length === 0) return null;
  return (
    <View style={[styles.list, { borderLeftColor: theme.accent }]}>
      {highlights.map((h) => {
        const surface = sentence.slice(h.start, h.end);
        const showLemma = h.lemma.toLowerCase() !== surface.toLowerCase();
        return (
          <View key={h.start} style={styles.note}>
            <Txt variant="lead" style={styles.word}>
              {surface}
              {showLemma ? <Txt color="textSecondary"> ({h.lemma})</Txt> : null}
              {h.partOfSpeech ? <Txt variant="caption"> {h.partOfSpeech}</Txt> : null}
            </Txt>
            <Txt color="accent">{h.translation || '…'}</Txt>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderLeftWidth: 2, paddingLeft: Spacing.three, gap: Spacing.three },
  note: { gap: Spacing.half },
  word: { fontWeight: '600' },
});
