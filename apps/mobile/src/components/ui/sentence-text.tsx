// A sentence with its unknown words run over by a highlighter. Words can be tappable.
import { type Highlight, type Segment, type Span, segment } from '@marginalia/core';
import { StyleSheet, Text, type TextStyle } from 'react-native';

import { Fonts, TextSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface SentenceTextProps {
  sentence: string;
  highlights: readonly Highlight[];
  size?: 'sentence' | 'lead' | 'body';
  /** Makes each word tappable (used while choosing what to highlight). */
  onPressWord?: (word: Segment) => void;
  /** A word whose meaning is being fetched. */
  pending?: Span | null;
  numberOfLines?: number;
}

export function SentenceText({ sentence, highlights, size = 'sentence', onPressWord, pending, numberOfLines }: SentenceTextProps) {
  const theme = useTheme();
  const marked: TextStyle = { backgroundColor: theme.marker, color: theme.markerText };
  const waiting: TextStyle = { textDecorationLine: 'underline', textDecorationStyle: 'dotted', color: theme.accent };

  return (
    <Text style={[styles.base, TextSize[size], { color: theme.text }]} numberOfLines={numberOfLines}>
      {segment(sentence, highlights).map((piece) => {
        const isPending = pending != null && piece.start >= pending.start && piece.end <= pending.end;
        const tappable = onPressWord && piece.isWord;
        return (
          <Text
            key={piece.start}
            style={[piece.highlight && marked, isPending && waiting]}
            onPress={tappable ? () => onPressWord(piece) : undefined}
            accessibilityRole={tappable ? 'button' : undefined}
            accessibilityLabel={tappable ? `${piece.text}${piece.highlight ? ', highlighted' : ''}` : undefined}
            suppressHighlighting>
            {piece.text}
          </Text>
        );
      })}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: { fontFamily: Fonts?.serif },
});
