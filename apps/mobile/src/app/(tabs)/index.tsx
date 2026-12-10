import { type Grade, dueCards, formatInterval, DAY_MS } from '@marginalia/core';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { Button } from '@/components/ui/button';
import { GlossList } from '@/components/ui/gloss-list';
import { Screen } from '@/components/ui/screen';
import { SentenceText } from '@/components/ui/sentence-text';
import { Txt } from '@/components/ui/txt';
import { Motion, Radius, Spacing } from '@/constants/theme';
import { deckStore, reviewCard } from '@/features/deck/deck-store';
import { deckStats, nextDueAt } from '@/features/deck/stats';
import { GradeBar } from '@/features/review/grade-bar';
import { speakSentence } from '@/features/review/speak';
import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';
import { useStore } from '@/lib/store';

export default function ReviewScreen() {
  const theme = useTheme();
  const cards = useStore(deckStore, (s) => s.cards);
  const [now, setNow] = useState(() => Date.now());
  const [revealed, setRevealed] = useState(false);

  const stats = deckStats(cards, now);
  const card = dueCards(cards, now)[0];

  const grade = (value: Grade) => {
    if (!card) return;
    tapFeedback();
    reviewCard(card.id, value);
    setRevealed(false);
    setNow(Date.now());
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Txt variant="label">
          {stats.due} due · {stats.reviewedToday} done today
        </Txt>
        <Txt variant="title">Review</Txt>
      </View>

      {card ? (
        <Animated.View key={card.id} entering={FadeIn.duration(Motion.normal)} style={styles.session}>
          <View style={[styles.page, { backgroundColor: theme.surface, borderColor: theme.hairline, shadowColor: theme.text }]}>
            <View style={styles.pageTop}>
              <Txt variant="label" numberOfLines={1} style={styles.source}>
                {card.source || 'Sentence'}
              </Txt>
              <Pressable accessibilityRole="button" accessibilityLabel="Listen" hitSlop={12} onPress={() => speakSentence(card.sentence)}>
                <SymbolView name="speaker.wave.2" size={22} tintColor={theme.textSecondary} fallback={<Txt variant="caption">Listen</Txt>} />
              </Pressable>
            </View>
            {revealed ? (
              <Animated.View entering={FadeInDown.duration(Motion.normal)} style={styles.answer}>
                <SentenceText sentence={card.sentence} highlights={card.highlights} />
                <View style={[styles.rule, { backgroundColor: theme.hairline }]} />
                <Txt variant="lead" color="textSecondary">
                  {card.translation}
                </Txt>
                <GlossList sentence={card.sentence} highlights={card.highlights} />
              </Animated.View>
            ) : (
              // The whole face of the card is the reveal target; the button below is the explicit one.
              <Pressable accessible={false} onPress={() => setRevealed(true)} style={styles.face}>
                <SentenceText sentence={card.sentence} highlights={card.highlights} />
                <Txt variant="caption" style={styles.hint}>
                  Recall the highlighted words, then tap to check
                </Txt>
              </Pressable>
            )}
          </View>
          {revealed ? (
            <Animated.View entering={FadeInDown.duration(Motion.normal)}>
              <GradeBar srs={card.srs} onGrade={grade} />
            </Animated.View>
          ) : (
            <Button label="Show translation" onPress={() => setRevealed(true)} />
          )}
        </Animated.View>
      ) : (
        <Caught total={stats.total} nextDue={nextDueAt(cards)} now={now} onRefresh={() => setNow(Date.now())} />
      )}
    </Screen>
  );
}

interface CaughtProps {
  total: number;
  nextDue: number | null;
  now: number;
  onRefresh: () => void;
}

function Caught({ total, nextDue, now, onRefresh }: CaughtProps) {
  const empty = total === 0;
  const wait = nextDue === null ? null : formatInterval(Math.max(nextDue - now, 60_000) / DAY_MS);
  return (
    <View style={styles.caught}>
      <Txt variant="lead">
        {empty
          ? 'Your deck is empty. Read a sentence aloud from the book in your hands and it becomes your first card.'
          : `Nothing left for now. The next card comes back in ${wait}.`}
      </Txt>
      <Button label={empty ? 'Add the first card' : 'Add a card'} onPress={() => router.navigate('/add')} />
      {empty ? null : <Button label="Check again" kind="quiet" onPress={onRefresh} />}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: Spacing.one, marginBottom: Spacing.five },
  session: { gap: Spacing.four },
  page: {
    gap: Spacing.four,
    padding: Spacing.four,
    paddingBottom: Spacing.five,
    minHeight: 300,
    borderRadius: Radius.large,
    borderWidth: 1,
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  pageTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.three },
  source: { flex: 1 },
  answer: { gap: Spacing.four },
  face: { flex: 1, gap: Spacing.four },
  rule: { height: 1 },
  hint: { marginTop: 'auto' },
  caught: { gap: Spacing.three, marginTop: Spacing.five },
});
