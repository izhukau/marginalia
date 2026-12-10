import { type Card, formatInterval, isDue, DAY_MS } from '@marginalia/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { Field } from '@/components/ui/field';
import { Screen } from '@/components/ui/screen';
import { SentenceText } from '@/components/ui/sentence-text';
import { Txt } from '@/components/ui/txt';
import { Spacing } from '@/constants/theme';
import { deckStore, selectVisibleCards } from '@/features/deck/deck-store';
import { syncNow, syncStore } from '@/features/deck/sync';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/store';

function matches(card: Card, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [card.sentence, card.translation, card.source, ...card.highlights.flatMap((h) => [h.lemma, h.translation])];
  return haystack.some((text) => text.toLowerCase().includes(q));
}

function dueLabel(card: Card, now: number): string {
  return isDue(card, now) ? 'due' : `in ${formatInterval((card.srs.due - now) / DAY_MS)}`;
}

export default function LibraryScreen() {
  const theme = useTheme();
  const cards = useStore(deckStore, (s) => s.cards);
  const syncing = useStore(syncStore, (s) => s.status === 'syncing');
  const [query, setQuery] = useState('');
  const now = useNow();
  const visible = selectVisibleCards(cards)
    .filter((c) => matches(c, query))
    .sort((a, b) => b.createdAt - a.createdAt);

  return (
    <Screen scroll={false}>
      <View style={styles.header}>
        <Txt variant="label">{selectVisibleCards(cards).length} cards</Txt>
        <Txt variant="title">Library</Txt>
        <Field label="Search" value={query} onChangeText={setQuery} placeholder="Word, translation or book" autoCorrect={false} clearButtonMode="while-editing" />
      </View>
      <FlatList
        data={visible}
        keyExtractor={(card) => card.id}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={syncing} onRefresh={() => void syncNow()} tintColor={theme.accent} />}
        ItemSeparatorComponent={() => <View style={[styles.separator, { backgroundColor: theme.hairline }]} />}
        ListEmptyComponent={<Txt color="textSecondary">{query ? 'Nothing matches that search.' : 'No cards yet.'}</Txt>}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/card/[id]', params: { id: item.id } })}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.surfaceSunken }]}>
            <SentenceText sentence={item.sentence} highlights={item.highlights} size="lead" numberOfLines={3} />
            <Txt variant="caption" numberOfLines={1}>
              {[dueLabel(item, now), item.source].filter(Boolean).join(' · ')}
            </Txt>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: Spacing.one, marginBottom: Spacing.three },
  row: { paddingVertical: Spacing.three, gap: Spacing.two },
  separator: { height: 1 },
});
