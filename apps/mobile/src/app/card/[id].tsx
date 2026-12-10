import { DAY_MS, formatInterval, isDue, isNew } from '@marginalia/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { GlossList } from '@/components/ui/gloss-list';
import { Screen } from '@/components/ui/screen';
import { SentenceText } from '@/components/ui/sentence-text';
import { Txt } from '@/components/ui/txt';
import { Spacing } from '@/constants/theme';
import { deckStore, deleteCard } from '@/features/deck/deck-store';
import { speakSentence } from '@/features/review/speak';
import { useNow } from '@/hooks/use-now';
import { useStore } from '@/lib/store';

export default function CardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const card = useStore(deckStore, (s) => s.cards.find((c) => c.id === id && !c.deleted));
  const [confirming, setConfirming] = useState(false);
  const now = useNow();

  if (!card) {
    return (
      <Screen tabbed={false}>
        <Txt variant="lead">This card no longer exists.</Txt>
      </Screen>
    );
  }

  const schedule = isNew(card)
    ? 'Not reviewed yet'
    : isDue(card, now)
      ? 'Due now'
      : `Next review in ${formatInterval((card.srs.due - now) / DAY_MS)}`;

  const remove = () => {
    deleteCard(card.id);
    router.back();
  };

  return (
    <Screen tabbed={false}>
      <View style={styles.body}>
        <Txt variant="label">{card.source || 'Sentence'}</Txt>
        <SentenceText sentence={card.sentence} highlights={card.highlights} />
        <Txt variant="lead" color="textSecondary">
          {card.translation}
        </Txt>
        <GlossList sentence={card.sentence} highlights={card.highlights} />
        <Txt variant="caption">
          {schedule} · {card.srs.repetitions} in a row · {card.srs.lapses} forgotten
        </Txt>
        <Button label="Listen" kind="quiet" onPress={() => speakSentence(card.sentence)} />
        {confirming ? (
          <View style={styles.confirm}>
            <Button label="Keep" kind="quiet" onPress={() => setConfirming(false)} style={styles.half} />
            <Button label="Delete for good" kind="danger" onPress={remove} style={styles.half} />
          </View>
        ) : (
          <Button label="Delete card" kind="danger" onPress={() => setConfirming(true)} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: Spacing.four },
  confirm: { flexDirection: 'row', gap: Spacing.three },
  half: { flex: 1 },
});
